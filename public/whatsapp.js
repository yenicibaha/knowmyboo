// The WhatsApp page. It hands the chosen file to chat-worker.js and only ever gets back names and numbers.
// This page must not import live.js or anything else that can talk to the server.
import { METRICS, YEAR } from "./chat.js";
import { agreement, forget, guide, signatures } from "./consent.js";
import { cleanName } from "./core.js";
import { BG, L, P, btn, go, h, mute, num, progress, shareCard, stack, toast, venn, who, lang } from "./ui.js";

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
    [L("Veri isteği", "Petición de datos", "Data request"), async () => { await fetch("/health?test"); }],
    [L("Arka plan gönderimi", "Envío en segundo plano", "Background send"), () => blocked(() => navigator.sendBeacon("/health?test"))],
    [L("Gizli görsel isteği", "Imagen oculta", "Hidden image request"), () => new Promise((ok, no) => { const i = new Image(); i.onload = ok; i.onerror = no; i.src = "/og.png?test"; })],
    [L("Canlı bağlantı", "Conexión en vivo", "Live connection"), () => blocked(() => new WebSocket(`wss://${location.host}/`))],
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

async function load(message, err, button) {
  const label = button.textContent;
  err.textContent = ""; button.disabled = true; button.textContent = L("Okunuyor…", "Leyendo…", "Reading…");
  try { if (!worker) newWorker(); return names(await ask(message)); }
  catch (e) {
    // Offline, a stopped worker cannot be loaded again. A wrong file does not harm it, so keep it for another try.
    if (navigator.onLine || !["group", "one", "empty"].includes(e.message)) { stopWorker(); if (navigator.onLine) newWorker(); }
    const again = L("Sohbeti “Medyasız” seçeneğiyle tekrar dışa aktarıp dene.", "Exporta el chat de nuevo “Sin archivos”.", "Export the chat again with “Without media” and try once more.");
    err.textContent = {
      group: L("Bu bir grup sohbetine benziyor. İkinizin birebir sohbetini seç.", "Parece un grupo. Elige el chat de ustedes dos.", "This looks like a group chat. Choose the one-to-one chat between you two."),
      one: L("Bu dosyada tek kişinin mesajları var. İkinizin sohbetini seç.", "Solo hay mensajes de una persona. Elige su chat.", "This file has messages from only one person. Choose the chat between you two."),
      empty: L("Bu dosyada WhatsApp mesajı bulunamadı. Dışa aktarılan .txt ya da .zip dosyasını seç.", "No hay mensajes de WhatsApp. Elige el .txt o .zip exportado.", "No WhatsApp messages found in this file. Choose the exported .txt or .zip file."),
      size: L("Dosya çok büyük. ", "El archivo es muy grande. ", "The file is too large. ") + again,
    }[e.message] || L("Dosya okunamadı. ", "No se pudo leer. ", "The file couldn't be read. ") + again;
  }
  button.disabled = false; button.textContent = label;
}

function intro() {
  stopWorker(); forget();
  go(() => {
    // The worker starts now, while online, so that reading still works after the internet is turned off.
    if (!worker) newWorker();
    const err = h("p", { className: "err", role: "alert" });
    const proof = h("div", { ariaLive: "polite" });
    const demo = btn(L("Örnek sohbetle dene", "Probar con un ejemplo", "Try a sample chat"), () => load({ open: true, demo: lang }, err, demo), "ghost");
    return [
      h("h1", {}, L("Siz tahmin edin, mesajlar söylesin", "Adivinen, y que hablen los mensajes", "You guess, the messages tell")),
      h("p", {}, L("Kim daha çok trip atıyor, kim geç cevap veriyor? Önce tahmin edersin, sonra sohbetiniz gerçeği gösterir.", "¿Quién hace más drama, quién tarda en responder? Primero adivinas, luego el chat dice la verdad.", "Who sulks more, who replies late? You guess first, then your chat shows the truth.")),
      stack(btn(L("Dosyam hazır, sözleşmeye geç", "Tengo el archivo, ir al acuerdo", "I have my file, go to the agreement"), () => agreement(choose, intro), "main"), demo, err),
      guide(),
      h("div", { className: "panel" }, h("h3", {}, L("Mesajların telefonundan çıkmaz", "Tus mensajes no salen del móvil", "Your messages never leave your phone")),
        h("p", { className: "small" }, L("Dosya bize yüklenmez, tarayıcının içinde sayılır. Bu sayfanın dışarı veri göndermesi de kapalı. İnanma, dene:", "El archivo no se sube; se cuenta en el navegador. Esta página tampoco puede enviar datos. Compruébalo:", "The file isn't uploaded to us. It's counted inside your browser. This page is also blocked from sending data out. Don't take our word for it, try:")),
        proof, btn(L("Göndermeyi dene", "Intentar enviar", "Try to send"), async (e) => {
          const b = e.currentTarget; b.disabled = true;
          const r = await selfTest(), n = r.filter((x) => x[1]).length;
          proof.replaceChildren(h("ul", { className: "proof" }, r.map(([k, ok]) => h("li", {}, h("span", {}, k), h("b", {}, ok ? L("engellendi", "bloqueado", "blocked") : L("geçti", "pasó", "got through"))))),
            h("p", { className: "small" }, n === r.length ? L("Dört yolun dördü de tarayıcı tarafından engellendi.", `El navegador bloqueó las ${n} vías.`, "Your browser blocked all four routes.") : L("Tarayıcın bazı yolları engellemedi. Güncelle ya da interneti kapatarak kullan.", "Tu navegador no bloqueó todo. Actualízalo o úsalo sin internet.", "Your browser didn't block some routes. Update it, or use this page with the internet off.")));
          b.disabled = false;
        })),
      mute(L("WhatsApp veya Meta ile bağlantımız yok.", "No tenemos relación con WhatsApp ni Meta.", "We have no connection with WhatsApp or Meta."), true),
    ];
  }, { mode: "chat" });
}

// Only reached after both people have signed. The file input does not exist before this screen.
function choose() {
  go(() => {
    const err = h("p", { className: "err", role: "alert" });
    const file = h("input", { type: "file", accept: ".txt,.zip,text/plain,application/zip", hidden: true, onchange: async () => { if (file.files[0]) { await load({ open: true, file: file.files[0] }, err, pick); file.value = ""; } } });
    const pick = btn(L("Sohbet dosyasını seç", "Elegir archivo del chat", "Choose the chat file"), () => file.click(), "main");
    return [
      h("h1", {}, L("Şimdi dosyayı seçin", "Ahora elijan el archivo", "Now choose the file")), signatures(),
      stack(err, pick, file, btn(L("Vazgeç", "Cancelar", "Cancel"), intro, "ghost")),
      mute(L("Dosya hiçbir durumda gönderilmez. Emin olmak istersen interneti kapatıp da seçebilirsin, sonuç yine çıkar.", "El archivo no se envía en ningún caso. Si quieres comprobarlo, apaga internet y elígelo: funciona igual.", "The file is never sent. If you want to be sure, turn off the internet and then choose it. You'll still get the result."), true),
    ];
  }, { mode: "chat" });
}

function names(info) {
  go(() => {
    const inputs = info.names.map((n) => h("input", { type: "text", maxLength: 24, autocomplete: "off", value: cleanName(n) }));
    let busy = false;
    const start = async (year) => {
      const who = inputs.map((x, i) => cleanName(x.value) || L(`${i + 1}. kişi`, `Persona ${i + 1}`, `Person ${i + 1}`));
      if (who[0] === who[1]) return toast(L("İki isim farklı olsun", "Usa dos nombres distintos", "Use two different names"));
      if (busy) return; busy = true;
      try {
        const { report } = await ask({ year });
        stopWorker(); // the chat text is gone from memory from here on
        report.rounds = report.rounds.map((r) => ({ ...METRICS.find((m) => m.id === r.id), ...r }));
        guess(report, who, year, report.rounds.slice(0, 6), 0, 0);
      } catch { intro(); toast(L("Bir şeyler ters gitti, tekrar dene", "Algo falló, inténtalo de nuevo", "Something went wrong, try again")); }
    };
    return [
      h("h1", {}, L(`${num(info.total)} mesaj bulundu`, `${num(info.total)} mensajes`, `${num(info.total)} messages found`)),
      mute(L("Karnede görünecek isimleri düzeltebilirsin.", "Puedes cambiar los nombres que se verán.", "You can fix the names shown on the card.")),
      stack(inputs.map((x, i) => h("label", {}, h("span", { className: i ? "dot b" : "dot" }, L(` ${i + 1}. kişi`, ` Persona ${i + 1}`, ` Person ${i + 1}`)), x)),
        info.recent >= 50 && btn(L(`${YEAR} yılını say`, `Contar ${YEAR}`, `Count ${YEAR}`), () => start(YEAR), "main"),
        btn(L("Bütün sohbeti say", "Contar todo el chat", "Count the whole chat"), () => start(null), info.recent >= 50 ? "ghost" : "main")),
    ];
  }, { mode: "chat" });
}

function guess(r, names, year, rounds, i, right) {
  if (i === rounds.length) return result(r, names, year, rounds.length, right);
  const m = rounds[i];
  const reveal = (w) => {
    const max = Math.max(...m.v), ok = w === m.winner;
    go(() => [
      h("div", { className: "top" }, h("span", {}, P(m.q))), h("h1", {}, ok ? L("Bildin!", "¡Acertaste!", "You got it!") : L("Yanıldın", "Fallaste", "Not this time")),
      h("p", {}, L("Doğru cevap: ", "Respuesta: ", "The answer: "), h("strong", {}, names[m.winner])),
      h("div", { className: "bars" }, names.map((n, k) => {
        const bar = h("i"); bar.style.width = `${(m.v[k] / max) * 100}%`;
        return h("div", {}, h("span", {}, h("span", {}, n), h("span", {}, `${num(m.v[k])} ${P(m.unit)}`)), bar);
      })),
      m.id === "slow" && mute(L("Ortalama cevap süresi. 8 saatten uzun aralar sayılmaz.", "Promedio de respuesta. No cuenta pausas de más de 8 horas.", "Average reply time. Gaps over 8 hours aren't counted."), true),
      btn(i + 1 === rounds.length ? L("Karneyi gör", "Ver boletín", "See the report card") : L("Sıradaki", "Siguiente", "Next"), () => guess(r, names, year, rounds, i + 1, right + ok), "main"),
    ], { mode: "chat" });
  };
  go(() => [
    h("div", { className: "top" }, h("span", {}, L("Tahmin et", "Adivina", "Guess")), h("span", {}, `${i + 1} / ${rounds.length}`)), progress(i / rounds.length),
    h("h2", {}, P(m.q)), h("div", { className: "duo" }, names.map((n, w) => btn(n, () => reveal(w)))),
  ], { mode: "chat" });
}

function result(r, names, year, total, right) {
  const quiet = r.silence.ms / 3600e3, pct = total ? (right / total) * 100 : 0;
  const on = new Set(), word = METRICS.length + 2;
  r.rounds.forEach((m, i) => on.size < 5 && on.add(i));
  let first = true;
  go(() => {
    const date = (t) => new Date(t).toLocaleDateString(L("tr-TR", "es-ES", "en-GB"), { day: "numeric", month: "short", year: "numeric" });
    const facts = [
      ...r.rounds.map((m, i) => ({ id: i, k: P(m.label), v: names[m.winner], d: m.v.map((x, j) => `${names[j]} ${num(x)}`).join(" · ") + ` ${P(m.unit)}` })),
      quiet >= 1 && { id: word - 2, k: L("En uzun sessizlik", "Silencio más largo", "Longest silence"), v: quiet >= 48 ? `${Math.floor(quiet / 24)} ${L("gün", "días", "days")}` : `${Math.floor(quiet)} ${L("saat", "horas", "hours")}`, d: L(`Bozan: ${names[r.silence.breaker]}`, `Lo rompió: ${names[r.silence.breaker]}`, `Broken by: ${names[r.silence.breaker]}`) },
      r.emoji && { id: word - 1, k: L("En çok emoji", "Emoji favorito", "Top emoji"), v: r.emoji, d: L("İkinizin toplamında", "Entre los dos", "Both of you together") },
      r.word && { id: word, k: L("En çok kelime", "Palabra favorita", "Top word"), v: r.word, d: L("Mesajlarınızdan geldiği için kartta kapalı başlar", "Sale de sus mensajes, por eso empieza oculta en la tarjeta", "It comes from your messages, so it starts hidden on the card") },
    ].filter(Boolean);
    const line = total ? L(`${total} tahminden ${right} doğru. ${pct >= 80 ? "Birbirinizi ezberlemişsiniz." : pct >= 50 ? "Fena değil, ama şaşırdın." : "Hangi ilişkiyi anlatıyordun?"}`, `${right} de ${total} aciertos. ${pct >= 80 ? "Se conocen de memoria." : pct >= 50 ? "Nada mal, con sorpresas." : "¿De qué relación hablabas?"}`, `${right} right out of ${total} guesses. ${pct >= 80 ? "You know each other by heart." : pct >= 50 ? "Not bad, but there were surprises." : "Which relationship were you describing?"}`) : L("Her konuda berabere kaldınız.", "Empate en todo.", "You tied on everything.");
    const title = year ? L(`${year} WhatsApp Karnesi`, `Boletín WhatsApp ${year}`, `${year} WhatsApp Report Card`) : L("WhatsApp Karnesi", "Boletín WhatsApp", "WhatsApp Report Card");
    const from = first ? 0 : undefined; first = false;
    return [
      venn(num(r.total), 0.45, from), who(...names),
      h("div", { className: "center" }, h("h1", {}, L("mesaj yazdınız", "mensajes", "messages between you")), h("p", {}, line)),
      h("ul", { className: "list" }, facts.map((f) => h("li", {}, h("span", { className: "row" }, f.k, h("b", {}, f.v)), h("span", { className: "small" }, f.d)))),
      r.from && mute(L(`${date(r.from)} ile ${date(r.to)} arasında, konuştuğunuz ${num(r.days)} gün sayıldı. WhatsApp uzun sohbetlerin eski kısmını dosyaya koymayabilir.`, `Entre ${date(r.from)} y ${date(r.to)}, ${num(r.days)} días con mensajes. WhatsApp puede omitir la parte antigua de chats largos.`, `We counted ${num(r.days)} days with messages between ${date(r.from)} and ${date(r.to)}. WhatsApp may leave out the older part of long chats.`), true),
      h("fieldset", {}, h("legend", {}, L("Kartta ne görünsün?", "¿Qué mostrar en la tarjeta?", "What should the card show?")), facts.map((f) => h("label", { className: "check" },
        h("input", { type: "checkbox", checked: on.has(f.id), onchange: (e) => {
          if (!e.target.checked) return on.delete(f.id);
          if (on.size >= 5) { e.target.checked = false; return toast(L("Karta en fazla 5 satır sığıyor", "Caben 5 filas como máximo", "The card fits up to 5 rows")); }
          on.add(f.id);
        } }), `${f.k}: ${f.v}`))),
      stack(btn(L("Kartı paylaş", "Compartir tarjeta", "Share the card"), () => shareCard({ title, names, big: num(r.total), overlap: 0.45, grade: L("mesaj yazdık", "mensajes", "messages written"), line, ask: L("Sizinki ne diyor?", "¿Y el suyo?", "What does yours say?"), bg: BG.chat, rows: facts.filter((f) => on.has(f.id)).map((f) => [f.k, f.v]) }), "main"),
        btn(L("Sonucu sil", "Borrar resultado", "Delete the result"), () => { intro(); toast(L("Silindi", "Borrado", "Deleted")); }, "ghost")),
      h("div", { className: "panel" }, h("h3", {}, L("İşin bitince", "Al terminar", "When you're done")),
        h("ol", { className: "small steps" }, [
          L("Kartı paylaş ya da kaydet.", "Comparte o guarda la tarjeta.", "Share or save the card."),
          L("Bu sekmeyi kapat. Mesajlar zaten silindi, sonuç da sekmeyle birlikte silinir. İnterneti kapattıysan sekmeyi kapattıktan sonra aç.", "Cierra esta pestaña. Los mensajes ya se borraron y el resultado se borra con ella. Si apagaste internet, enciéndelo después de cerrarla.", "Close this tab. The messages are already erased, and the result goes with the tab. If you turned the internet off, turn it back on after closing it."),
          L("Dışa aktardığın sohbet dosyasını Dosyalar uygulamasından sil, “Son Silinenler”i de boşalt.", "Borra el archivo exportado desde Archivos y vacía “Eliminado”.", "Delete the exported chat file in your Files app and empty “Recently Deleted” too."),
        ].map((t) => h("li", {}, t)))),
      stack(btn(L("Oyunları gör", "Ver los juegos", "See the games"), () => location.assign("/"), "ghost")),
    ];
  }, { mode: "chat" });
}

intro();
// Leaving the page wipes everything, including the copy browsers keep for the back button.
addEventListener("pagehide", () => { stopWorker(); forget(); document.getElementById("app").replaceChildren(); });
addEventListener("pageshow", (e) => { if (e.persisted) intro(); });
