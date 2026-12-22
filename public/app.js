import { YEAR, QUESTIONS, fill, cleanName, encodeLink, decodeLink, score, verdict, parseChat, pickPair, analyze, readExport, demoChat } from "./core.js";
import { drawCard } from "./card.js";

const app = document.getElementById("app"), toastEl = document.getElementById("toast");
const ON_WHATSAPP = location.pathname.startsWith("/whatsapp");
// Anonymous event counter: sends only a fixed word, never names or answers.
// The WhatsApp page never calls it, and its CSP blocks connections anyway.
const count = (event) => { if (!ON_WHATSAPP) navigator.sendBeacon?.(`/c/${event}`); };
const openWhatsApp = () => location.assign("/whatsapp");
const num = (n) => n.toLocaleString("tr-TR");

// Text always goes through text nodes, so names from links or chats can never become markup.
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k in el && k !== "list") el[k] = v; else el.setAttribute(k, v);
  }
  el.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false));
  return el;
}
const btn = (text, onclick, className = "") => h("button", { type: "button", onclick, className }, text);
function show(...kids) {
  app.replaceChildren(...kids.flat().filter(Boolean));
  scrollTo(0, 0);
  const t = app.querySelector("h1,h2");
  if (t) { t.tabIndex = -1; t.focus({ preventScroll: true }); }
}
let toastTimer;
function toast(t) { toastEl.textContent = t; clearTimeout(toastTimer); toastTimer = setTimeout(() => (toastEl.textContent = ""), 3500); }

const linkFor = (kind, data) => `${location.origin}/#${kind}=${encodeLink(data)}`;
async function sendLink(text, url) {
  if (navigator.share) {
    try { return await navigator.share({ text, url }); } catch (e) { if (e.name === "AbortError") return; }
  }
  try { await navigator.clipboard.writeText(`${text} ${url}`); toast("Link kopyalandı"); }
  catch { prompt("Linki kopyala:", url); }
}
async function shareCard(card) {
  const blob = await drawCard({ ...card, host: location.host });
  const file = new File([blob], "cift-karnesi.png", { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try { return await navigator.share({ files: [file] }); } catch (e) { if (e.name === "AbortError") return; }
  }
  const url = URL.createObjectURL(blob);
  h("a", { href: url, download: file.name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  toast("Karne indirildi");
}
function paper({ title, names, big, grade, line }, rows) {
  return h("section", { className: "paper" },
    h("h2", {}, title), h("p", { className: "names" }, names),
    h("div", { className: "mark" }, h("div", { className: big.length > 4 ? "pct long" : "pct" }, big), h("p", {}, h("b", {}, grade), line)),
    h("ul", { className: "rows" }, rows));
}

// ---------------------------------------------------------------- Home and quiz

function home() {
  show(
    h("h1", {}, `${YEAR}'da yüzde kaç biz?`),
    h("p", { className: "soft" }, "Aynı 10 soruyu ayrı ayrı cevaplayın. Ne kadar aynı düşünüyorsanız karneniz o kadar yüksek."),
    h("div", { className: "stack" },
      btn("Karnemizi çıkar", names, "main"),
      btn("WhatsApp'tan gerçeği öğren", openWhatsApp)),
    h("p", { className: "soft small" }, "Üyelik yok. Cevaplarınız sunucumuza kaydedilmez, yalnızca kaç kez oynandığı anonim olarak sayılır."));
}

function names() {
  const a = h("input", { type: "text", maxLength: 24, autocomplete: "given-name", required: true });
  const b = h("input", { type: "text", maxLength: 24, autocomplete: "off", required: true });
  const err = h("p", { className: "err", role: "alert" });
  show(h("h2", {}, "Kimler karne alıyor?"), h("form", {
    className: "stack", noValidate: true,
    onsubmit: (e) => {
      e.preventDefault();
      const A = cleanName(a.value), B = cleanName(b.value);
      if (!A || !B) { err.textContent = "İki ismi de yaz."; (A ? b : a).focus(); return; }
      if (A.toLocaleLowerCase("tr") === B.toLocaleLowerCase("tr")) { err.textContent = "İsimler aynı olmasın, soruda kim kimdir karışır."; b.focus(); return; }
      count("start");
      quiz(A, B, A, (x) => handOff({ v: 1, a: A, b: B, x }));
    },
  }, h("label", {}, "Senin adın", a), h("label", {}, "Sevgilinin adı", b), err, h("button", { className: "main" }, "Sorulara geç")));
}

function quiz(a, b, who, done, answers = []) {
  const i = answers.length;
  if (i === QUESTIONS.length) return done(answers);
  const { q, o } = QUESTIONS[i];
  show(
    h("p", { className: "soft small" }, `${who} cevaplıyor · ${i + 1}/${QUESTIONS.length}`),
    progress(i / QUESTIONS.length),
    h("h2", {}, fill(q, a, b)),
    h("div", { className: "stack" }, o.map((t, n) => btn(fill(t, a, b), () => quiz(a, b, who, done, [...answers, n])))),
    i > 0 && h("div", { className: "stack" }, btn("Önceki soru", () => quiz(a, b, who, done, answers.slice(0, -1)), "ghost")));
}
function progress(f) { const i = h("i"); i.style.width = `${f * 100}%`; return h("div", { className: "progress", ariaHidden: "true" }, i); }

function handOff(d) {
  show(
    h("h2", {}, `Şimdi sıra şu kişide: ${d.b}`),
    h("p", { className: "soft" }, "Cevapların hazır. Karne, ikiniz de bitirince açılıyor."),
    h("div", { className: "stack" },
      btn("Linki gönder", () => { count("send"); sendLink(`${YEAR} karnemizin yarısını doldurdum. Sıra sende:`, linkFor("oyna", d)); }, "main"),
      btn("Yan yanayız, telefonu veriyorum", () => partner(d), "ghost")),
    h("p", { className: "soft small" }, "Cevapların linkin içinde taşınır. Linki yalnızca sevgiline gönder."));
}
function partner(d) {
  show(
    h("h1", {}, `Merhaba ${d.b}`),
    h("p", { className: "soft" }, `${d.a}, ${YEAR} karnenizin yarısını doldurdu. Aynı 10 soruyu sen de cevapla. Hile yapma, sonunda belli oluyor.`),
    h("div", { className: "stack" }, btn("Başla", () => quiz(d.a, d.b, d.b, (y) => { count("finish"); result({ ...d, y }, true); }), "main")));
}

function result(d, fresh) {
  const pct = score(d.x, d.y), v = verdict(pct);
  const head = { title: `${YEAR} Çift Karnesi`, names: `${d.a} ve ${d.b}`, big: `%${pct}`, grade: v.grade, line: v.line };
  const T = (i, n) => fill(QUESTIONS[i].o[n], d.a, d.b);
  const rows = QUESTIONS.map(({ q }, i) => {
    const same = d.x[i] === d.y[i];
    return h("li", {}, h("span", {}, fill(q, d.a, d.b)), h("strong", { className: same ? "ok" : "no" }, same ? "Aynı" : "Farklı"),
      h("span", { className: "wide" }, same ? `İkiniz de: ${T(i, d.x[i])}` : `${d.a}: ${T(i, d.x[i])} · ${d.b}: ${T(i, d.y[i])}`));
  });
  const who = (i) => (d.x[i] === d.y[i] ? T(i, d.x[i]) : "Anlaşamadılar");
  const card = { ...head, rows: [["Trip şampiyonu", who(0)], ["En çok bekleten", who(3)], ["Daha kıskanç", who(5)], ["Kavga konusu", who(4)], ["2027 tahmini", who(7)]] };
  show(paper(head, rows), h("div", { className: "stack" },
    btn("Karneyi paylaş", () => { count("share"); shareCard(card); }, "main"),
    fresh && btn(`Sonucu ${d.a} ile paylaş`, () => sendLink(`Karnemiz geldi: %${pct}`, linkFor("karne", d))),
    btn("WhatsApp'tan gerçeği öğren", openWhatsApp),
    btn("Yeni karne", restart, "ghost")));
}
function restart() { if (ON_WHATSAPP) return location.assign("/"); history.replaceState(null, "", "/"); home(); }

// ---------------------------------------------------------------- WhatsApp

function waIntro() {
  const err = h("p", { className: "err", role: "alert" });
  const both = h("input", { type: "checkbox", onchange: () => (err.textContent = "") });
  const file = h("input", { type: "file", accept: ".txt,.zip,text/plain,application/zip", hidden: true, onchange: () => file.files[0] && load(() => readExport(file.files[0])) });
  const pick = btn("Sohbet dosyasını seç", () => {
    if (!both.checked) { err.textContent = "Önce ikinizin de istediğini onayla."; both.focus(); return; }
    file.click();
  }, "main");
  async function load(read) {
    err.textContent = ""; pick.disabled = true; pick.textContent = "Okunuyor…";
    await new Promise((r) => setTimeout(r, 30));
    try {
      const messages = parseChat(await read());
      const p = pickPair(messages);
      if (!messages.length) throw new Error("empty");
      if (p.error) throw new Error(p.error);
      return waNames(messages, p.pair);
    } catch (e) {
      err.textContent = {
        group: "Bu bir grup sohbetine benziyor. İkinizin birebir sohbetini seç.",
        one: "Bu dosyada tek kişinin mesajları var. İkinizin sohbetini seç.",
        empty: "Bu dosyada WhatsApp mesajı bulunamadı. Dışa aktarılan .txt ya da .zip dosyasını seç.",
        size: "Dosya çok büyük. Sohbeti “Medyasız” seçeneğiyle tekrar dışa aktar.",
      }[e.message] || "Dosya okunamadı. Sohbeti “Medyasız” seçeneğiyle tekrar dışa aktarıp dene.";
    }
    pick.disabled = false; pick.textContent = "Sohbet dosyasını seç"; file.value = "";
  }
  show(
    h("h2", {}, "Siz tahmin edin, mesajlar söylesin"),
    h("p", { className: "soft" }, "Kim daha çok trip atıyor, kim geç cevap veriyor? Önce tahmin edersin, sonra WhatsApp sohbetiniz gerçeği gösterir."),
    h("div", { className: "proof" }, h("strong", {}, "Mesajların bu telefondan çıkmaz."),
      h("p", { className: "soft small" }, "Dosya bize yüklenmez, tarayıcının içinde sayılır. İnanma, dene: dosya telefonuna indiyse şimdi interneti kapat ve devam et. Yine çalışır.")),
    h("details", {}, h("summary", {}, "iPhone'da dosyayı nasıl alırım?"),
      h("ol", {}, ["Sohbeti aç, üstteki isme dokun.", "En altta “Sohbeti dışa aktar”ı seç.", "“Medyasız” seç.", "“Dosyalar'a Kaydet” ile kaydet."].map((t) => h("li", {}, t)))),
    h("details", {}, h("summary", {}, "Android'de dosyayı nasıl alırım?"),
      h("ol", {}, ["Sohbeti aç, sağ üstteki üç noktaya dokun.", "“Diğer”, sonra “Sohbeti dışa aktar”ı seç.", "“Medyasız” seç.", "Dosyalar'a ya da Drive'a kaydet."].map((t) => h("li", {}, t)))),
    h("div", { className: "stack" },
      h("label", { className: "check" }, both, "İkimiz de bu sohbetin analiz edilmesini istiyoruz."),
      err, pick, file,
      btn("Örnek sohbetle dene", () => load(async () => demoChat()), "ghost")));
}

function waNames(messages, pair) {
  const years = messages.filter((m) => new Date(m.t).getFullYear() === YEAR).length;
  const inputs = pair.map((n) => h("input", { type: "text", maxLength: 24, value: cleanName(n), autocomplete: "off" }));
  const go = (year) => {
    const shown = inputs.map((x, i) => cleanName(x.value) || `Kişi ${i + 1}`);
    if (shown[0] === shown[1]) return toast("İki isim farklı olsun");
    const r = analyze(messages, pair, year);
    guess(r, shown, year, r.rounds.slice(0, 6), 0, 0);
  };
  show(
    h("h2", {}, `${num(messages.length)} mesaj bulundu`),
    h("p", { className: "soft" }, "Karnede görünecek isimleri düzeltebilirsin."),
    h("div", { className: "stack" }, inputs.map((x, i) => h("label", {}, `${i + 1}. kişi`, x)),
      years >= 50 && btn(`${YEAR} karnesini çıkar`, () => go(YEAR), "main"),
      btn("Bütün sohbeti say", () => go(null), years >= 50 ? "ghost" : "main")));
}

function guess(r, names, year, rounds, i, right) {
  if (i === rounds.length) return waResult(r, names, year, rounds.length, right);
  const m = rounds[i], next = (w) => guess(r, names, year, rounds, i + 1, right + (w === m.winner));
  show(
    h("p", { className: "soft small" }, `Tahmin ${i + 1}/${rounds.length}`), progress(i / rounds.length),
    h("h2", {}, m.q),
    h("div", { className: "stack duo" }, names.map((n, w) => btn(n, () => reveal(w)))));
  function reveal(w) {
    const max = Math.max(...m.v);
    show(
      h("p", { className: "soft small" }, m.q),
      h("h2", {}, w === m.winner ? `Bildin: ${names[m.winner]}` : `Yanıldın: ${names[m.winner]}`),
      h("div", { className: "bars" }, names.map((n, k) => {
        const bar = h("i"); bar.style.width = `${(m.v[k] / max) * 100}%`;
        return h("div", { className: k === m.winner ? "bar win" : "bar" }, h("span", {}, h("span", {}, n), h("span", {}, `${num(m.v[k])} ${m.unit}`)), bar);
      })),
      m.id === "slow" && h("p", { className: "soft small" }, "Ortanca cevap süresi. 8 saatten uzun aralar sayılmaz."),
      btn(i + 1 === rounds.length ? "Karneyi gör" : "Sıradaki", () => next(w), "main"));
  }
}

function waResult(r, names, year, total, right) {
  const date = (t) => new Date(t).toLocaleDateString("tr-TR", { day: "numeric", month: "short", year: "numeric" });
  const quiet = r.silence.ms / 3600e3;
  const facts = [
    ...r.rounds.map((m) => ({ k: m.label, v: names[m.winner], d: m.v.map((x, i) => `${names[i]} ${num(x)}`).join(" · ") + ` ${m.unit}`, on: true })),
    quiet >= 1 && { k: "En uzun sessizlik", v: quiet >= 48 ? `${Math.floor(quiet / 24)} gün` : `${Math.floor(quiet)} saat`, d: `Bozan: ${names[r.silence.breaker]}`, on: true },
    r.emoji && { k: "Yılın emojisi", v: r.emoji, d: "En çok kullandığınız", on: true },
    r.word && { k: "Yılın kelimesi", v: r.word, d: "Mesajlarınızdan geldiği için kartta kapalı başlar", on: false },
  ].filter(Boolean);
  const pct = total ? Math.round((right / total) * 100) : 0;
  const head = {
    title: year ? `${year} WhatsApp Karnesi` : "WhatsApp Karnesi", names: `${names[0]} ve ${names[1]}`,
    big: num(r.total), grade: "mesaj yazdınız",
    line: total ? `${total} tahminden ${right} doğru. ${pct >= 80 ? "Birbirinizi ezberlemişsiniz." : pct >= 50 ? "Fena değil, ama şaşırdın." : "Hangi ilişkiyi anlatıyordun?"}` : "Her konuda berabere kaldınız.",
  };
  const boxes = facts.map((f) => h("input", { type: "checkbox", checked: f.on }));
  // The card has room for five rows.
  const limit = () => { let n = 0; boxes.forEach((b) => b.checked && ++n > 5 && (b.checked = false)); };
  limit();
  boxes.forEach((b) => (b.onchange = () => {
    if (boxes.filter((x) => x.checked).length > 5) { b.checked = false; toast("Karta en fazla 5 satır sığıyor"); }
  }));
  show(
    paper(head, facts.map((f) => h("li", {}, h("span", {}, f.k), h("strong", {}, f.v), h("span", { className: "wide" }, f.d)))),
    r.from && h("p", { className: "soft small" }, `${date(r.from)} ile ${date(r.to)} arasında, konuştuğunuz ${num(r.days)} gün sayıldı. WhatsApp uzun sohbetlerin eski kısmını dosyaya koymayabilir.`),
    h("fieldset", {}, h("legend", {}, "Paylaşılacak kartta ne görünsün?"),
      facts.map((f, i) => h("label", { className: "check" }, boxes[i], `${f.k}: ${f.v}`))),
    h("div", { className: "stack" },
      btn("Karneyi paylaş", () => shareCard({ ...head, rows: facts.filter((_, i) => boxes[i].checked).map((f) => [f.k, f.v]) }), "main"),
      btn("10 soruluk karneyi yap", () => location.assign("/#yeni"), "ghost")));
}

// ---------------------------------------------------------------- Routing

function route() {
  if (ON_WHATSAPP) return waIntro();
  if (location.hash === "#yeni") { history.replaceState(null, "", "/"); return names(); }
  const [, kind, data] = /^#(oyna|karne)=(.+)$/.exec(location.hash) || [];
  if (!kind) return home();
  const d = decodeLink(data);
  if (d && kind === "karne" && d.y) return result(d, false);
  if (d && kind === "oyna") count("partner");
  if (d && kind === "oyna") return partner({ v: 1, a: d.a, b: d.b, x: d.x });
  show(h("h2", {}, "Bu link bozulmuş"), h("p", { className: "soft" }, "Link kopyalanırken eksik kalmış olabilir. Tekrar göndermesini iste ya da kendi karneni başlat."),
    h("div", { className: "stack" }, btn("Yeni karne başlat", restart, "main")));
}
document.getElementById("home").onclick = (e) => { e.preventDefault(); restart(); };
addEventListener("hashchange", route);
count("visit");
route();
