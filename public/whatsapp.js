// The WhatsApp page. It hands the chosen file to chat-worker.js and only ever gets back names and numbers.
// This page must not import live.js or anything else that can talk to the server.
import { METRICS, YEAR } from "./chat.js";
import { agreement, guide } from "./consent.js";
import { cleanName } from "./core.js";
import { BG, L, P, btn, go, h, mute, num, progress, refresh, shareCard, stack, toast, venn, who, lang } from "./ui.js";

// Readers are loaded while online and wait, because the file is only read with the internet off.
// Each one is terminated after a result, so the spares cover a second chat without reconnecting.
let worker, spares = [];
const stopWorker = () => { worker?.terminate(); worker = null; };
function prepare() {
  const policy = window.trustedTypes?.createPolicy ? (prepare.policy ??= trustedTypes.createPolicy("chat", { createScriptURL: (u) => { if (u !== "/chat-worker.js") throw new Error("url"); return u; } })) : { createScriptURL: (u) => u };
  while (navigator.onLine && spares.length < 3) {
    const w = new Worker(policy.createScriptURL("/chat-worker.js"), { type: "module" }), spare = { w, ready: false };
    // Redraw only when this changes what the person can do. The file picker may be open right now.
    const update = (f) => { const could = canRead(); f(); if (stage === "choose" && could !== canRead()) refresh(); };
    w.onmessage = () => update(() => (spare.ready = true));
    w.onerror = () => update(() => (spares = spares.filter((x) => x !== spare)));
    spares.push(spare);
  }
}
const canRead = () => !!worker || spares.some((x) => x.ready);
function ask(message) {
  if (!worker) { const i = Math.max(0, spares.findIndex((x) => x.ready)); worker = spares.splice(i, 1)[0]?.w; }
  return new Promise((ok, no) => {
    const w = worker;
    if (!w) return no(new Error("file"));
    // "gone": this reader was already replaced, for example because the internet came back.
    const fail = (why) => { if (worker !== w) return no(new Error("gone")); stopWorker(); no(new Error(why)); }, timer = setTimeout(() => fail("size"), 60e3);
    worker.onmessage = ({ data }) => { if (data.ready) return; clearTimeout(timer); data.error ? no(new Error(data.error)) : ok(data); };
    worker.onerror = () => { clearTimeout(timer); fail("file"); };
    worker.postMessage(message);
  });
}

// "choose": waiting for a file. "held": the reader has a real chat in memory. "result": its numbers are on screen.
// A real chat and the internet never exist here at the same time: whichever stage it is, a connection wipes it.
let stage = "", since = null;
addEventListener("offline", () => { if (stage === "choose") { refresh(); toast(L("İnternet kapandı, dosyayı seçebilirsin", "Sin internet: ya puedes elegir el archivo", "The internet is off, you can choose the file")); } });
addEventListener("online", () => {
  if (stage === "choose") refresh();
  else if (stage === "held") { stopWorker(); choose(); toast(L("İnternet açıldı. Mesajları sildik, kapatıp yeniden seç.", "Volvió internet. Borramos los mensajes; apágalo y elige de nuevo.", "The internet came back on. We erased the messages. Turn it off and choose again.")); }
  else if (stage === "result" || stage === "done") leave();
  prepare();
});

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

// What this page did since the file was chosen, measured when the result is ready.
const stored = async () => {
  try {
    const own = { ...localStorage }; delete own.lang;
    return JSON.stringify([own, { ...sessionStorage }, document.cookie, (await indexedDB.databases?.())?.length ?? 0, (await window.caches?.keys())?.length ?? 0]);
  } catch { return "blocked"; }
};
async function measure() {
  return { requests: performance.getEntriesByType("resource").filter((e) => e.startTime >= since.at && !e.name.startsWith("blob:")).length, clean: (await stored()) === since.stored };
}
function evidence(p) {
  const row = (k, v, ok) => h("li", {}, h("span", {}, k), h("b", { className: ok ? "" : "bad" }, v));
  return h("div", { className: "panel" }, h("h3", {}, L("Sohbetin ve internet hiç aynı anda açık olmadı", "Tu chat e internet nunca estuvieron abiertos a la vez", "Your chat and the internet were never on at the same time")),
    h("ul", { className: "proof" },
      row(L("Dosyayı seçtiğinden beri internet", "Internet desde que elegiste el archivo", "Internet since you chose the file"), L("kapalı", "apagado", "off"), true),
      row(L("Sayfanın bu sürede yaptığı istek", "Peticiones de la página en ese tiempo", "Requests this page made since then"), num(p.requests), !p.requests),
      row(L("Tarayıcıya kaydedilen sohbet bilgisi", "Datos del chat guardados en el navegador", "Chat data saved in the browser"), p.clean ? L("yok", "ninguno", "none") : L("değişiklik var", "hubo cambios", "something changed"), p.clean),
      row(L("Mesajlar", "Mensajes", "Messages"), L("bellekten silindi", "borrados de la memoria", "erased from memory"), true)),
    h("p", { className: "small" }, L("Bunları sayfa kendisi ölçtü. Asıl kanıt sende: uçak modunu sen açtın ve hâlâ açık. İnternet geldiği anda bu sayfa kendini siler ve ana sayfa açılır.", "Esto lo mide la propia página. La prueba la tienes tú: activaste el modo avión y sigue activo. En cuanto vuelva internet, esta página se borra y se abre la principal.", "The page measured these itself. The real proof is in your hands: you turned on airplane mode and it's still on. The moment the internet returns, this page erases itself and the home page opens.")));
}
// The result is gone from the page before the browser is asked to load anything.
function leave() {
  stopWorker(); stage = "leaving";
  go(() => [h("h1", {}, L("Silindi", "Borrado", "Erased")), h("p", {}, L("Ana sayfa açılıyor…", "Abriendo la página principal…", "Opening the home page…"))], { mode: "chat" });
  // Phones report a connection a moment before it works.
  setTimeout(() => (navigator.onLine ? location.replace("/#silindi") : done()), 1500);
}
function done() {
  stopWorker(); stage = "done";
  go(() => [
    h("h1", {}, L("Sonuç silindi", "Resultado borrado", "The result is erased")),
    h("p", {}, L("Şimdi interneti aç. Ana sayfa kendiliğinden açılır.", "Ahora enciende internet. La página principal se abrirá sola.", "Now turn the internet back on. The home page opens by itself.")),
    stack(btn(L("Başka sohbet say", "Contar otro chat", "Count another chat"), intro, "ghost")),
  ], { mode: "chat" });
}

async function load(message, err, button) {
  const label = button.textContent;
  err.textContent = ""; button.disabled = true; button.textContent = L("Okunuyor…", "Leyendo…", "Reading…");
  if (message.file) { stage = "held"; since = { at: performance.now(), stored: await stored() }; }
  try { return names(await ask(message)); }
  catch (e) {
    if (e.message === "gone") return;
    if (message.file) stage = "choose";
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
  stopWorker(); stage = ""; prepare();
  go(() => {
    const err = h("p", { className: "err", role: "alert" });
    const proof = h("div", { ariaLive: "polite" });
    const demo = btn(L("Örnek sohbetle dene", "Probar con un ejemplo", "Try a sample chat"), () => load({ open: true, demo: lang }, err, demo), "ghost");
    return [
      h("h1", {}, L("Siz tahmin edin, mesajlar söylesin", "Adivinen, y que hablen los mensajes", "You guess, the messages tell")),
      h("p", {}, L("Kim daha çok trip atıyor, kim geç cevap veriyor? Önce tahmin edersin, sonra sohbetiniz gerçeği gösterir.", "¿Quién hace más drama, quién tarda en responder? Primero adivinas, luego el chat dice la verdad.", "Who sulks more, who replies late? You guess first, then your chat shows the truth.")),
      stack(btn(L("Dosyam hazır, sözleşmeye geç", "Tengo el archivo, ir al acuerdo", "I have my file, go to the agreement"), () => agreement(choose, intro), "main"), demo, err),
      guide(),
      h("div", { className: "panel" }, h("h3", {}, L("Mesajların telefonundan çıkmaz", "Tus mensajes no salen del móvil", "Your messages never leave your phone")),
        h("p", { className: "small" }, L("Dosya bize yüklenmez, tarayıcının içinde sayılır. Sayım da yalnızca internet kapalıyken yapılır. Bu sayfanın dışarı veri göndermesi ayrıca kapalı. İnanma, dene:", "El archivo no se sube; se cuenta en el navegador. Además, solo se cuenta con internet apagado. Esta página tampoco puede enviar datos. Compruébalo:", "The file isn't uploaded to us. It's counted inside your browser, and only while the internet is off. This page is also blocked from sending data out. Don't take our word for it, try:")),
        proof, btn(L("Göndermeyi dene", "Intentar enviar", "Try to send"), async (e) => {
          const b = e.currentTarget; b.disabled = true;
          const r = await selfTest(), n = r.filter((x) => x[1]).length;
          proof.replaceChildren(h("ul", { className: "proof" }, r.map(([k, ok]) => h("li", {}, h("span", {}, k), h("b", {}, ok ? L("engellendi", "bloqueado", "blocked") : L("geçti", "pasó", "got through"))))),
            h("p", { className: "small" }, n === r.length ? L("Dört yolun dördü de tarayıcı tarafından engellendi.", `El navegador bloqueó las ${n} vías.`, "Your browser blocked all four routes.") : L("Tarayıcın bazı yolları engellemedi, güncellemeni öneririz. Dosya yine de yalnızca internet kapalıyken okunur.", "Tu navegador no bloqueó todo; conviene actualizarlo. Aun así, el archivo solo se lee sin internet.", "Your browser didn't block some routes, so it's worth updating. The file is still read only while the internet is off.")));
          b.disabled = false;
        })),
      mute(L("WhatsApp veya Meta ile bağlantımız yok.", "No tenemos relación con WhatsApp ni Meta.", "We have no connection with WhatsApp or Meta."), true),
    ];
  }, { mode: "chat" });
}

// Only reached after the agreement. The file input exists only while the internet is off.
function choose() {
  stage = "choose";
  go(() => {
    const online = navigator.onLine, err = h("p", { className: "err", role: "alert" });
    const net = h("p", { className: online ? "net" : "net off" }, online ? L("İnternet açık", "Internet encendido", "The internet is on") : L("İnternet kapalı", "Internet apagado", "The internet is off"));
    const cancel = btn(L("Vazgeç", "Cancelar", "Cancel"), intro, "ghost");
    if (online) return [
      h("h1", {}, L("Şimdi interneti kapatın", "Ahora apaguen internet", "Now turn off the internet")), net,
      h("div", { className: "panel" }, h("ol", { className: "steps" }, [
        L("Bu sayfadan çıkma. Ekranın üstünden aşağı kaydır (iPhone'da sağ üst köşeden).", "No salgas de esta página. Desliza desde arriba (en iPhone, desde la esquina derecha).", "Stay on this page. Swipe down from the top of the screen (on iPhone, from the top right corner)."),
        L("Uçak modunu aç. Wi-Fi hâlâ açıksa onu da kapat.", "Activa el modo avión. Si el Wi-Fi sigue encendido, apágalo también.", "Turn on airplane mode. If Wi-Fi is still on, turn that off too."),
        L("Buraya dön. Dosya seçme düğmesi kendiliğinden çıkar.", "Vuelve aquí. El botón para elegir el archivo aparecerá solo.", "Come back here. The button to choose the file appears by itself."),
      ].map((t) => h("li", {}, t)))),
      stack(cancel),
      mute(L("Kapattığın halde açık görünüyorsa VPN'i de kapat. Bilgisayardaysan Wi-Fi'ı kapatman ya da kabloyu çıkarman yeter.", "Si lo apagaste y sigue apareciendo encendido, apaga también la VPN. En un ordenador basta con apagar el Wi-Fi o quitar el cable.", "If you turned it off and it still shows as on, turn off your VPN too. On a computer, turning off Wi-Fi or unplugging the cable is enough."), true),
    ];
    if (!canRead()) return [
      h("h1", {}, L("Bir kez daha bağlanman gerekiyor", "Conéctate una vez más", "You need to connect once more")), net,
      h("p", {}, L("Dosyayı okuyan bölüm henüz telefonuna inmemiş. İnterneti aç, birkaç saniye bekle, sonra yeniden kapat.", "La parte que lee el archivo aún no está en tu móvil. Enciende internet, espera unos segundos y apágalo de nuevo.", "The part that reads the file isn't on your phone yet. Turn the internet on, wait a few seconds, then turn it off again.")), stack(cancel),
    ];
    const file = h("input", { type: "file", accept: ".txt,.zip,text/plain,application/zip", hidden: true, onchange: async () => {
      const chosen = file.files[0]; if (!chosen) return;
      if (navigator.onLine) return refresh();
      await load({ open: true, file: chosen }, err, pick); file.value = "";
    } });
    const pick = btn(L("Sohbet dosyasını seç", "Elegir archivo del chat", "Choose the chat file"), () => file.click(), "main");
    return [
      h("h1", {}, L("Şimdi dosyayı seçin", "Ahora elijan el archivo", "Now choose the file")), net,
      stack(err, pick, file, cancel),
      mute(L("Sonuç çıkana kadar interneti açma. Açarsan mesajları sileriz ve dosyayı yeniden seçmen gerekir.", "No enciendas internet hasta ver el resultado. Si lo haces, borramos los mensajes y tendrás que elegir el archivo otra vez.", "Keep the internet off until you see the result. If you turn it on, we erase the messages and you'll need to choose the file again."), true),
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
        report.proof = stage === "held" ? await measure() : null;
        if (stage === "held") stage = "result"; else if (stage) return; // the internet came back in between
        report.rounds = report.rounds.map((r) => ({ ...METRICS.find((m) => m.id === r.id), ...r }));
        guess(report, who, year, report.rounds.slice(0, 6), 0, 0);
      } catch (e) { if (e.message === "gone") return; intro(); toast(L("Bir şeyler ters gitti, tekrar dene", "Algo falló, inténtalo de nuevo", "Something went wrong, try again")); }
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
        r.proof ? btn(L("Bitirdim, sonucu sil", "Terminé, borrar resultado", "I'm done, delete the result"), done, "ghost") : btn(L("Sonucu sil", "Borrar resultado", "Delete the result"), () => { intro(); toast(L("Silindi", "Borrado", "Deleted")); }, "ghost")),
      r.proof && evidence(r.proof),
      r.proof && h("div", { className: "panel" }, h("h3", {}, L("İşin bitince", "Al terminar", "When you're done")),
        h("ol", { className: "small steps" }, [
          L("“Kartı paylaş”a dokun ve görüntüyü telefonuna kaydet. İnternet açılınca buradaki sonuç silinir.", "Toca “Compartir tarjeta” y guarda la imagen en tu móvil. Al volver internet, este resultado se borra.", "Tap “Share the card” and save the image to your phone. When the internet returns, the result here is erased."),
          L("İnterneti aç. Bu sayfa kendini siler ve ana sayfa açılır.", "Enciende internet. Esta página se borra y se abre la principal.", "Turn the internet back on. This page erases itself and the home page opens."),
          L("Dışa aktardığın sohbet dosyasını Dosyalar uygulamasından sil, “Son Silinenler”i de boşalt.", "Borra el archivo exportado desde Archivos y vacía “Eliminado”.", "Delete the exported chat file in your Files app and empty “Recently Deleted” too."),
        ].map((t) => h("li", {}, t)))),
      !r.proof && stack(btn(L("Oyunları gör", "Ver los juegos", "See the games"), () => location.assign("/"), "ghost")),
    ];
  }, { mode: "chat" });
}

intro();
// Leaving the page wipes everything, including the copy browsers keep for the back button.
addEventListener("pagehide", () => { stopWorker(); document.getElementById("app").replaceChildren(); });
addEventListener("pageshow", (e) => { if (e.persisted) intro(); });
