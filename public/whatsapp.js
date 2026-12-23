// The WhatsApp page. It hands the chosen file to chat-worker.js and only ever gets back names and numbers.
// This page must not import live.js or anything else that can talk to the server.
import { METRICS, YEAR } from "./chat.js";
import { cleanName } from "./core.js";
import { BG, L, P, btn, go, h, mute, num, progress, shareCard, stack, toast, venn, who } from "./ui.js";

let worker;
const stopWorker = () => { worker?.terminate(); worker = null; };
function newWorker() {
  stopWorker();
  const policy = window.trustedTypes?.createPolicy ? (newWorker.policy ??= trustedTypes.createPolicy("chat", { createScriptURL: (u) => { if (u !== "/chat-worker.js") throw new Error("url"); return u; } })) : { createScriptURL: (u) => u };
  worker = new Worker(policy.createScriptURL("/chat-worker.js"), { type: "module" });
}
function ask(message) {
  return new Promise((ok, no) => {
    const timer = setTimeout(() => { stopWorker(); no(new Error("size")); }, 60e3);
    worker.onmessage = ({ data }) => { clearTimeout(timer); data.error ? no(new Error(data.error)) : ok(data); };
    worker.onerror = () => { clearTimeout(timer); no(new Error("file")); };
    worker.postMessage(message);
  });
}

// Tries to send a dummy request in every way a page can, so people can watch the browser refuse.
// The requests carry nothing.
async function selfTest() {
  const tries = [
    [L("Veri isteği", "Petición de datos"), async () => { await fetch("/health?test"); }],
    [L("Arka plan gönderimi", "Envío en segundo plano"), () => blocked(() => navigator.sendBeacon("/health?test"))],
    [L("Gizli görsel isteği", "Imagen oculta"), () => new Promise((ok, no) => { const i = new Image(); i.onload = ok; i.onerror = no; i.src = "/og.png?test"; })],
    [L("Canlı bağlantı", "Conexión en vivo"), () => blocked(() => new WebSocket(`wss://${location.host}/`))],
  ];
  const out = [];
  for (const [name, run] of tries) out.push([name, await Promise.resolve().then(run).then(() => false, () => true)]);
  return out;
}
// Some refusals are silent, so the browser's own policy event is what counts.
function blocked(run) {
  return new Promise((ok, no) => {
    const seen = () => no(new Error("blocked"));
    document.addEventListener("securitypolicyviolation", seen, { once: true });
    setTimeout(() => { document.removeEventListener("securitypolicyviolation", seen); ok(); }, 600);
    try { run(); } catch { seen(); }
  });
}

let strict = false;
function intro() {
  stopWorker();
  go(() => {
    const err = h("p", { className: "err", role: "alert" });
    const both = h("input", { type: "checkbox", onchange: () => (err.textContent = "") });
    const only = h("input", { type: "checkbox", checked: strict, onchange: () => { strict = only.checked; err.textContent = ""; } });
    const file = h("input", { type: "file", accept: ".txt,.zip,text/plain,application/zip", hidden: true, onchange: () => file.files[0] && load({ open: true, file: file.files[0] }) });
    const label = L("Sohbet dosyasını seç", "Elegir archivo del chat");
    const pick = btn(label, () => {
      if (!both.checked) { err.textContent = L("Önce ikinizin de istediğini onayla.", "Primero confirma que ambos quieren."); both.focus(); return; }
      if (strict && navigator.onLine) { err.textContent = L("İnternet hâlâ açık. Uçak modunu aç, Wi-Fi'ı da kapat.", "Aún hay internet. Activa el modo avión y apaga el Wi-Fi."); return; }
      file.click();
    }, "main");
    async function load(message) {
      err.textContent = ""; pick.disabled = true; pick.textContent = L("Okunuyor…", "Leyendo…");
      try { if (!worker) newWorker(); return names(await ask(message)); }
      catch (e) {
        stopWorker(); if (navigator.onLine) newWorker();
        const again = L("Sohbeti “Medyasız” seçeneğiyle tekrar dışa aktarıp dene.", "Exporta el chat de nuevo “Sin archivos”.");
        err.textContent = {
          group: L("Bu bir grup sohbetine benziyor. İkinizin birebir sohbetini seç.", "Parece un grupo. Elige el chat de ustedes dos."),
          one: L("Bu dosyada tek kişinin mesajları var. İkinizin sohbetini seç.", "Solo hay mensajes de una persona. Elige su chat."),
          empty: L("Bu dosyada WhatsApp mesajı bulunamadı. Dışa aktarılan .txt ya da .zip dosyasını seç.", "No hay mensajes de WhatsApp. Elige el .txt o .zip exportado."),
          size: L("Dosya çok büyük. ", "El archivo es muy grande. ") + again,
        }[e.message] || L("Dosya okunamadı. ", "No se pudo leer. ") + again;
      }
      pick.disabled = false; pick.textContent = label; file.value = "";
    }
    // The worker starts now, while online, so that reading still works after the internet is turned off.
    if (!worker) newWorker();
    const how = (title, steps) => h("details", {}, h("summary", {}, title), h("ol", {}, steps.map((t) => h("li", {}, t))));
    const proof = h("div", { ariaLive: "polite" });
    const net = h("p", { className: "small" });
    const showNet = () => { net.textContent = navigator.onLine ? L("İnternet şu an açık.", "Internet está activado.") : L("İnternet kapalı. Dosyanı şimdi seçebilirsin.", "Sin internet. Ya puedes elegir el archivo."); };
    window.ononline = window.onoffline = showNet; showNet();
    return [
      h("h1", {}, L("Siz tahmin edin, mesajlar söylesin", "Adivinen, y que hablen los mensajes")),
      h("p", {}, L("Kim daha çok trip atıyor, kim geç cevap veriyor? Önce tahmin edersin, sonra sohbetiniz gerçeği gösterir.", "¿Quién hace más drama, quién tarda en responder? Primero adivinas, luego el chat dice la verdad.")),
      h("div", { className: "panel" }, h("h3", {}, L("Mesajların telefonundan çıkmaz", "Tus mensajes no salen del móvil")),
        h("p", { className: "small" }, L("Dosya bize yüklenmez, tarayıcının içinde sayılır. Bu sayfanın dışarı veri göndermesi de kapalı. İnanma, dene:", "El archivo no se sube; se cuenta en el navegador. Esta página tampoco puede enviar datos. Compruébalo:")),
        proof, btn(L("Göndermeyi dene", "Intentar enviar"), async (e) => {
          const b = e.currentTarget; b.disabled = true;
          const r = await selfTest(), n = r.filter((x) => x[1]).length;
          proof.replaceChildren(h("ul", { className: "proof" }, r.map(([k, ok]) => h("li", {}, h("span", {}, k), h("b", {}, ok ? L("engellendi", "bloqueado") : L("geçti", "pasó"))))),
            h("p", { className: "small" }, n === r.length ? L("Dört yolun dördü de tarayıcı tarafından engellendi.", `El navegador bloqueó las ${n} vías.`) : L("Tarayıcın bazı yolları engellemedi. Güncelle ya da interneti kapatarak kullan.", "Tu navegador no bloqueó todo. Actualízalo o úsalo sin internet.")));
          b.disabled = false;
        })),
      how(L("iPhone'da dosyayı nasıl alırım?", "¿Cómo lo exporto en iPhone?"), L(["Sohbeti aç, üstteki isme dokun.", "En altta “Sohbeti dışa aktar”ı seç.", "“Medyasız” seç.", "“Dosyalar'a Kaydet” ile “iPhone'umda” bölümüne kaydet."], ["Abre el chat y toca el nombre arriba.", "Abajo, elige “Exportar chat”.", "Elige “Sin archivos”.", "Guárdalo en Archivos, “En mi iPhone”."])),
      how(L("Android'de dosyayı nasıl alırım?", "¿Cómo lo exporto en Android?"), L(["Sohbeti aç, sağ üstteki üç noktaya dokun.", "“Diğer”, sonra “Sohbeti dışa aktar”ı seç.", "“Medyasız” seç.", "Telefonundaki dosya uygulamasına kaydet."], ["Abre el chat y toca los tres puntos.", "“Más” y luego “Exportar chat”.", "Elige “Sin archivos”.", "Guárdalo en la app de archivos del móvil."])),
      stack(h("label", { className: "check" }, both, L("İkimiz de bu sohbetin analiz edilmesini istiyoruz.", "Ambos queremos analizar este chat.")),
        h("label", { className: "check" }, only, L("Yalnızca internet kapalıyken oku.", "Leer solo sin internet.")), net, err, pick, file,
        btn(L("Örnek sohbetle dene", "Probar con un ejemplo"), () => load({ open: true, demo: true }), "ghost")),
      mute(L("WhatsApp veya Meta ile bağlantımız yok.", "No tenemos relación con WhatsApp ni Meta."), true),
    ];
  }, { mode: "chat" });
}

function names(info) {
  go(() => {
    const inputs = info.names.map((n) => h("input", { type: "text", maxLength: 24, autocomplete: "off", value: cleanName(n) }));
    let busy = false;
    const start = async (year) => {
      const who = inputs.map((x, i) => cleanName(x.value) || L(`${i + 1}. kişi`, `Persona ${i + 1}`));
      if (who[0] === who[1]) return toast(L("İki isim farklı olsun", "Usa dos nombres distintos"));
      if (busy) return; busy = true;
      try {
        const { report } = await ask({ year });
        stopWorker(); // the chat text is gone from memory from here on
        report.rounds = report.rounds.map((r) => ({ ...METRICS.find((m) => m.id === r.id), ...r }));
        guess(report, who, year, report.rounds.slice(0, 6), 0, 0);
      } catch { intro(); toast(L("Bir şeyler ters gitti, tekrar dene", "Algo falló, inténtalo de nuevo")); }
    };
    return [
      h("h1", {}, L(`${num(info.total)} mesaj bulundu`, `${num(info.total)} mensajes`)),
      mute(L("Karnede görünecek isimleri düzeltebilirsin.", "Puedes cambiar los nombres que se verán.")),
      stack(inputs.map((x, i) => h("label", {}, h("span", { className: i ? "dot b" : "dot" }, L(` ${i + 1}. kişi`, ` Persona ${i + 1}`)), x)),
        info.recent >= 50 && btn(L(`${YEAR} yılını say`, `Contar ${YEAR}`), () => start(YEAR), "main"),
        btn(L("Bütün sohbeti say", "Contar todo el chat"), () => start(null), info.recent >= 50 ? "ghost" : "main")),
    ];
  }, { mode: "chat" });
}

function guess(r, names, year, rounds, i, right) {
  if (i === rounds.length) return result(r, names, year, rounds.length, right);
  const m = rounds[i];
  const reveal = (w) => {
    const max = Math.max(...m.v), ok = w === m.winner;
    go(() => [
      h("div", { className: "top" }, h("span", {}, P(m.q))), h("h1", {}, ok ? L("Bildin!", "¡Acertaste!") : L("Yanıldın", "Fallaste")),
      h("p", {}, L("Doğru cevap: ", "Respuesta: "), h("strong", {}, names[m.winner])),
      h("div", { className: "bars" }, names.map((n, k) => {
        const bar = h("i"); bar.style.width = `${(m.v[k] / max) * 100}%`;
        return h("div", {}, h("span", {}, h("span", {}, n), h("span", {}, `${num(m.v[k])} ${P(m.unit)}`)), bar);
      })),
      m.id === "slow" && mute(L("Ortalama cevap süresi. 8 saatten uzun aralar sayılmaz.", "Promedio de respuesta. No cuenta pausas de más de 8 horas."), true),
      btn(i + 1 === rounds.length ? L("Karneyi gör", "Ver boletín") : L("Sıradaki", "Siguiente"), () => guess(r, names, year, rounds, i + 1, right + ok), "main"),
    ], { mode: "chat" });
  };
  go(() => [
    h("div", { className: "top" }, h("span", {}, L("Tahmin et", "Adivina")), h("span", {}, `${i + 1} / ${rounds.length}`)), progress(i / rounds.length),
    h("h2", {}, P(m.q)), h("div", { className: "duo" }, names.map((n, w) => btn(n, () => reveal(w)))),
  ], { mode: "chat" });
}

function result(r, names, year, total, right) {
  const quiet = r.silence.ms / 3600e3, pct = total ? (right / total) * 100 : 0;
  const on = new Set(), word = METRICS.length + 2;
  r.rounds.forEach((m, i) => on.size < 5 && on.add(i));
  let first = true;
  go(() => {
    const date = (t) => new Date(t).toLocaleDateString(L("tr-TR", "es-ES"), { day: "numeric", month: "short", year: "numeric" });
    const facts = [
      ...r.rounds.map((m, i) => ({ id: i, k: P(m.label), v: names[m.winner], d: m.v.map((x, j) => `${names[j]} ${num(x)}`).join(" · ") + ` ${P(m.unit)}` })),
      quiet >= 1 && { id: word - 2, k: L("En uzun sessizlik", "Silencio más largo"), v: quiet >= 48 ? `${Math.floor(quiet / 24)} ${L("gün", "días")}` : `${Math.floor(quiet)} ${L("saat", "horas")}`, d: L(`Bozan: ${names[r.silence.breaker]}`, `Lo rompió: ${names[r.silence.breaker]}`) },
      r.emoji && { id: word - 1, k: L("En çok emoji", "Emoji favorito"), v: r.emoji, d: L("İkinizin toplamında", "Entre los dos") },
      r.word && { id: word, k: L("En çok kelime", "Palabra favorita"), v: r.word, d: L("Mesajlarınızdan geldiği için kartta kapalı başlar", "Sale de sus mensajes, por eso empieza oculta en la tarjeta") },
    ].filter(Boolean);
    const line = total ? L(`${total} tahminden ${right} doğru. ${pct >= 80 ? "Birbirinizi ezberlemişsiniz." : pct >= 50 ? "Fena değil, ama şaşırdın." : "Hangi ilişkiyi anlatıyordun?"}`,
      `${right} de ${total} aciertos. ${pct >= 80 ? "Se conocen de memoria." : pct >= 50 ? "Nada mal, con sorpresas." : "¿De qué relación hablabas?"}`) : L("Her konuda berabere kaldınız.", "Empate en todo.");
    const title = year ? L(`${year} WhatsApp Karnesi`, `Boletín WhatsApp ${year}`) : L("WhatsApp Karnesi", "Boletín WhatsApp");
    const from = first ? 0 : undefined; first = false;
    return [
      venn(num(r.total), 0.45, from), who(...names),
      h("div", { className: "center" }, h("h1", {}, L("mesaj yazdınız", "mensajes")), h("p", {}, line)),
      h("ul", { className: "list" }, facts.map((f) => h("li", {}, h("span", { className: "row" }, f.k, h("b", {}, f.v)), h("span", { className: "small" }, f.d)))),
      r.from && mute(L(`${date(r.from)} ile ${date(r.to)} arasında, konuştuğunuz ${num(r.days)} gün sayıldı. WhatsApp uzun sohbetlerin eski kısmını dosyaya koymayabilir.`,
        `Entre ${date(r.from)} y ${date(r.to)}, ${num(r.days)} días con mensajes. WhatsApp puede omitir la parte antigua de chats largos.`), true),
      h("fieldset", {}, h("legend", {}, L("Kartta ne görünsün?", "¿Qué mostrar en la tarjeta?")), facts.map((f) => h("label", { className: "check" },
        h("input", { type: "checkbox", checked: on.has(f.id), onchange: (e) => {
          if (!e.target.checked) return on.delete(f.id);
          if (on.size >= 5) { e.target.checked = false; return toast(L("Karta en fazla 5 satır sığıyor", "Caben 5 filas como máximo")); }
          on.add(f.id);
        } }), `${f.k}: ${f.v}`))),
      stack(btn(L("Kartı paylaş", "Compartir tarjeta"), () => shareCard({ title, names, big: num(r.total), overlap: 0.45, grade: L("mesaj yazdık", "mensajes"), line, ask: L("Sizinki ne diyor?", "¿Y el suyo?"), bg: BG.chat, rows: facts.filter((f) => on.has(f.id)).map((f) => [f.k, f.v]) }), "main"),
        btn(L("Sonucu sil", "Borrar resultado"), () => { intro(); toast(L("Silindi", "Borrado")); }, "ghost")),
      h("div", { className: "panel" }, h("h3", {}, L("Son bir adım", "Un último paso")),
        h("p", { className: "small" }, L("Dışa aktardığın sohbet dosyası hâlâ telefonunda duruyor. Dosyalar uygulamasından sil, “Son Silinenler”i de boşalt.", "El archivo exportado sigue en tu móvil. Bórralo desde Archivos y vacía “Eliminado”."))),
      stack(btn(L("Oyunları gör", "Ver los juegos"), () => location.assign("/"), "ghost")),
    ];
  }, { mode: "chat" });
}

intro();
// Leaving the page wipes everything, including the copy browsers keep for the back button.
addEventListener("pagehide", () => { stopWorker(); document.getElementById("app").replaceChildren(); });
addEventListener("pageshow", (e) => { if (e.persisted) intro(); });
