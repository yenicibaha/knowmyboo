// The export guide and the privacy agreement on the WhatsApp page. The tick is not stored or sent.
import { L, btn, go, h, mute, stack, svg } from "./ui.js";

// ---------------------------------------------------------------- Export guide

const box = (x, y, w, hh, fill, r = 5) => svg("rect", { x, y, width: w, height: hh, rx: r, fill });
const words = (x, y, text, size = 8.5, fill = "#1a1030", anchor = "start") => svg("text", { x, y, "font-size": size, "font-weight": 750, fill, "text-anchor": anchor }, text);
const tap = (x, y) => svg("circle", { cx: x, cy: y, r: 11, fill: "#ff4b3a", "fill-opacity": 0.15, stroke: "#ff4b3a", "stroke-width": 3.5 });
const phone = (...inside) => svg("svg", { viewBox: "0 0 120 132", "aria-hidden": "true" }, box(0, 0, 120, 132, "#1a1030", 17), box(5, 5, 110, 122, "#fff", 13), ...inside);
const lines = (from, n) => Array.from({ length: n }, (_, i) => box(14, from + i * 19, i % 2 ? 58 : 76, 9, "#ece9f3"));
const bar = (text) => [box(5, 5, 110, 26, "#ece9f3", 13), svg("circle", { cx: 21, cy: 18, r: 7, fill: "#3d5afe" }), words(33, 21, text)];
const menu = (y, items, hit) => items.flatMap((t, i) => [box(12, y + i * 23, 96, 19, i === hit ? "#ffd84d" : "#ece9f3"), words(19, y + 13 + i * 23, t, 8)]);

// A window instead of a phone: square corners, for tablets and computers.
const pane = (...inside) => svg("svg", { viewBox: "0 0 120 132", "aria-hidden": "true" }, box(0, 0, 120, 132, "#1a1030", 9), box(4, 4, 112, 124, "#fff", 6), ...inside);
const head = (text) => [box(4, 4, 112, 27, "#ece9f3", 6), svg("circle", { cx: 20, cy: 18, r: 7, fill: "#3d5afe" }), words(32, 21, text)];
const dots = () => [12, 18, 24].map((y) => svg("circle", { cx: 103, cy: y, r: 1.8, fill: "#1a1030" }));

const love = () => L("Sevgilim", "Mi amor", "My love"), exportChat = () => L("Sohbeti dışa aktar", "Exportar chat", "Export chat"), without = () => L("Medyasız", "Sin archivos", "Without media"), attach = () => L("Medyayı ekle", "Adjuntar archivos", "Attach media");
const noMedia = () => L("“Medyasız”ı seç. Fotoğraflar dosyaya girmez.", "Elige “Sin archivos”. Las fotos no se incluyen.", "Choose “Without media”. Photos stay out of the file.");
const apple = (frame, top, save, place) => [
  [L("Sohbeti aç, üstteki isme dokun.", "Abre el chat y toca el nombre arriba.", "Open the chat and tap the name at the top."), frame(...top(love()), ...lines(44, 4), tap(94, 18))],
  [L("En alta in, “Sohbeti dışa aktar”a dokun.", "Baja hasta el final y toca “Exportar chat”.", "Scroll to the bottom and tap “Export chat”."), frame(...lines(14, 3), ...menu(76, [exportChat(), L("Sohbeti temizle", "Vaciar chat", "Clear chat")], 0), tap(100, 86))],
  [noMedia(), frame(...lines(14, 3), ...menu(76, [attach(), without()], 1), tap(100, 109))],
  [save, frame(...lines(14, 3), ...menu(76, [L("Dosyalar'a Kaydet", "Guardar en Archivos", "Save to Files"), place], 0), tap(100, 86))],
];
const google = (frame, top) => [
  [L("Sohbeti aç, sağ üstteki üç noktaya dokun.", "Abre el chat y toca los tres puntos.", "Open the chat and tap the three dots at the top right."), frame(...top(love()), ...dots(), ...lines(44, 4), tap(103, 18))],
  [L("“Diğer”e, sonra “Sohbeti dışa aktar”a dokun.", "Toca “Más” y luego “Exportar chat”.", "Tap “More”, then “Export chat”."), frame(...lines(14, 3), ...menu(76, [L("Diğer", "Más", "More"), exportChat()], 1), tap(100, 109))],
  [noMedia(), frame(...lines(14, 3), ...menu(76, [without(), attach()], 0), tap(100, 86))],
  [L("Açılan listeden dosya uygulamanı seç ve bu cihaza kaydet.", "Elige tu app de archivos y guárdalo en este dispositivo.", "Pick your files app from the list and save it to this device."), frame(...lines(14, 3), ...menu(76, [L("Dosyalar", "Archivos", "Files"), L("Bu cihaz", "Este dispositivo", "This device")], 0), tap(100, 86))],
];
// The same words as WhatsApp's own help page for Mac, Windows and WhatsApp Web.
const web = () => [
  [L("Sohbeti aç, üstündeki menüye (⋮) tıkla.", "Abre el chat y haz clic en su menú (⋮).", "Open the chat and click its menu (⋮)."), pane(...head(love()), ...dots(), ...lines(44, 4), tap(103, 18))],
  [L("“Sohbeti dışa aktar”a tıkla.", "Haz clic en “Exportar chat”.", "Click “Export chat”."), pane(...lines(14, 3), ...menu(76, [exportChat()], 0), tap(100, 86))],
  [L("“Tüm mesajlar”ı seç, “Dışa aktar”a tıkla.", "Elige “Todos los mensajes” y haz clic en “Exportar”.", "Choose “All messages” and click “Export”."), pane(...lines(14, 3), ...menu(76, [L("Tüm mesajlar", "Todos los mensajes", "All messages"), L("Dışa aktar", "Exportar", "Export")], 1), tap(100, 109))],
  [L("ZIP dosyası İndirilenler klasörüne iner. Açmana gerek yok.", "El ZIP va a la carpeta Descargas. No hace falta abrirlo.", "The ZIP file goes to your Downloads folder. No need to open it."), pane(...lines(14, 3), ...menu(76, [L("İndirilenler", "Descargas", "Downloads"), "chat.zip"], 1))],
];
const steps = {
  iphone: () => apple(phone, bar, L("“Dosyalar'a Kaydet”e dokun, “iPhone'umda”yı seç.", "Toca “Guardar en Archivos” y elige “En mi iPhone”.", "Tap “Save to Files” and choose “On My iPhone”."), L("iPhone'umda", "En mi iPhone", "On My iPhone")),
  android: () => google(phone, bar),
  ipad: () => apple(pane, head, L("“Dosyalar'a Kaydet”e dokun, “iPad'imde”yi seç.", "Toca “Guardar en Archivos” y elige “En mi iPad”.", "Tap “Save to Files” and choose “On My iPad”."), L("iPad'imde", "En mi iPad", "On My iPad")),
  androidtab: () => google(pane, head),
  mac: () => [
    [L("WhatsApp'ta sohbeti aç, üstteki isme tıkla.", "Abre el chat en WhatsApp y haz clic en el nombre.", "Open the chat in WhatsApp and click the name at the top."), pane(...head(love()), ...lines(44, 4), tap(94, 18))],
    [L("“Sohbeti dışa aktar”a tıkla.", "Haz clic en “Exportar chat”.", "Click “Export chat”."), pane(...lines(14, 3), ...menu(76, [exportChat()], 0), tap(100, 86))],
    [noMedia(), pane(...lines(14, 3), ...menu(76, [attach(), without()], 1), tap(100, 109))],
    [L("“Dosyalar'a Kaydet”i seç, İndirilenler klasörüne kaydet.", "Elige “Guardar en Archivos” y guárdalo en Descargas.", "Choose “Save to Files” and save it to your Downloads folder."), pane(...lines(14, 3), ...menu(76, [L("Dosyalar'a Kaydet", "Guardar en Archivos", "Save to Files"), L("İndirilenler", "Descargas", "Downloads")], 0), tap(100, 86))],
  ],
  windows: web, web,
};
const DEVICES = {
  phone: { name: () => L("Telefon", "Móvil", "Phone"), kinds: () => L("iPhone ya da Android", "iPhone o Android", "iPhone or Android"), systems: { iphone: "iPhone", android: "Android" }, icon: () => [box(19, 6, 26, 52, "currentColor", 7), box(23, 13, 18, 34, "#fff", 2)] },
  tablet: { name: () => L("Tablet", "Tableta", "Tablet"), kinds: () => L("iPad ya da Android", "iPad o Android", "iPad or Android"), systems: { ipad: "iPad", androidtab: "Android" }, icon: () => [box(11, 6, 42, 52, "currentColor", 7), box(16, 12, 32, 38, "#fff", 2)] },
  computer: { name: () => L("Bilgisayar", "Ordenador", "Computer"), kinds: () => L("Mac, Windows ya da WhatsApp Web", "Mac, Windows o WhatsApp Web", "Mac, Windows or WhatsApp Web"), systems: { mac: "Mac", windows: "Windows", web: "Web" }, icon: () => [box(9, 11, 46, 33, "currentColor", 5), box(14, 16, 36, 23, "#fff", 2), box(3, 47, 58, 7, "currentColor", 3)] },
};
// A first guess from the browser. The person decides; it only picks which tab opens first.
const agent = navigator.userAgent, droid = /Android/i.test(agent);
const pad = /iPad/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1);
const guessed = { phone: droid ? "android" : "iphone", tablet: droid ? "androidtab" : "ipad", computer: /Mac/.test(agent) ? "mac" : "windows" };
const likely = pad || (droid && !/Mobile/.test(agent)) ? "tablet" : /iPhone|Mobile/.test(agent) ? "phone" : "computer";
export let device = likely;
export const devicePicker = (done) => h("div", { className: "devices", role: "group", ariaLabel: L("Hangi cihazdasın?", "¿Qué dispositivo usas?", "Which device are you using?") }, Object.entries(DEVICES).map(([id, d]) =>
  h("button", { type: "button", className: id === likely ? "likely" : "", onclick: () => { device = id; done(); } }, svg("svg", { viewBox: "0 0 64 64", "aria-hidden": "true" }, ...d.icon()), h("span", {}, d.name(), h("small", {}, d.kinds())))));

export const stepTitles = () => [L("Dosyayı WhatsApp'tan al", "Saca el archivo de WhatsApp", "Get the file from WhatsApp"), L("Birlikte onaylayın, interneti kapatın", "Acepten juntos y apaguen internet", "Agree together and turn off the internet"), L("Dosyayı seçin, sonucu görün", "Elijan el archivo y vean el resultado", "Choose the file and see the result")];
export const stepBar = (n) => h("div", { className: "stepbar" }, h("p", {}, L(`Adım ${n} / 3`, `Paso ${n} de 3`, `Step ${n} of 3`)), h("div", { ariaHidden: "true" }, [1, 2, 3].map((i) => h("i", { className: i <= n ? "on" : "" }))));

export function guide() {
  const root = h("section", { className: "guide" }), { systems } = DEVICES[device];
  const draw = () => {
    const now = guessed[device];
    const tab = ([id, name], i) => { const b = btn(name, () => { guessed[device] = id; draw(); root.querySelectorAll(".tabs button")[i].focus(); }); b.ariaPressed = String(now === id); return b; };
    root.replaceChildren(h("div", { className: "tabs" }, Object.entries(systems).map(tab)),
      h("ol", { className: "how" }, steps[now]().map(([text, picture]) => h("li", {}, picture, h("span", {}, text)))),
      mute(L("“Sohbeti dışa aktar” çıkmıyorsa sohbet bilgisindeki “Gelişmiş sohbet gizliliği” açık olabilir. Partnerin açtıysa kapatmadan önce ona sor.", "Si no aparece “Exportar chat”, quizá está activada la “Privacidad avanzada del chat”. Si la activó tu pareja, pregúntale antes.", "If “Export chat” doesn't work, “Advanced chat privacy” may be on in the chat's info. If your partner turned it on, ask them before you turn it off."), true),
      mute(L("Menü adları WhatsApp sürümüne göre biraz değişebilir. Dosyayı kimseye gönderme, yalnızca cihazına kaydet.", "Los nombres pueden variar según la versión. No envíes el archivo a nadie, solo guárdalo.", "Menu names can vary a little between WhatsApp versions. Don't send the file to anyone, just save it to your device."), true));
  };
  draw();
  return root;
}

// ---------------------------------------------------------------- Privacy agreement

export function agreement(done, back) {
  go(() => {
    const err = h("p", { className: "err", role: "alert" });
    const tick = h("input", { type: "checkbox", onchange: () => (err.textContent = "") });
    return [
      stepBar(2), h("h1", {}, L("Önce birlikte okuyun", "Primero lean esto juntos", "Read this together first")),
      h("div", { className: "panel" }, h("h3", {}, L("Gizlilik sözleşmesi", "Acuerdo de privacidad", "Privacy agreement")),
        h("ol", { className: "terms" }, L([
          ["Verileriniz tarafımızca işlenmez.", "Mesajlarınız ve isimleriniz bize ulaşmaz. Göremeyiz, kaydetmeyiz, kimseyle paylaşmayız."],
          ["Sayım bu cihazda, internet kapalıyken yapılır.", "Dosyayı kendi tarayıcınız okur. Siteye yüklenmez, yapay zekâya gönderilmez."],
          ["Sitede kopya kalmaz.", "Mesajlar sonuç çıkınca silinir. İnternet açılınca sonuç da silinir ve ana sayfa açılır. Dışa aktardığınız dosya cihazınızda kalır, onu siz silersiniz."],
          ["Karneyi yalnızca siz paylaşabilirsiniz.", "Siz paylaşmadıkça sonucu başka kimse göremez."],
          ["İkinizin de onayı gerekir.", "Kutuyu işaretleyerek bu sohbetin bu cihazda sayılmasını kabul edersiniz."],
        ], [
          ["No tratamos sus datos.", "Sus mensajes y nombres no nos llegan. No los vemos, guardamos ni compartimos."],
          ["Se cuenta en este dispositivo y sin internet.", "Su propio navegador lee el archivo. No se sube ni se envía a una IA."],
          ["No queda copia en el sitio.", "Los mensajes se borran al salir el resultado. Al volver internet se borra también el resultado y se abre la página principal. El archivo exportado sigue en su dispositivo hasta que lo borren."],
          ["Solo ustedes pueden compartir el boletín.", "Si no lo comparten, nadie más ve el resultado."],
          ["Hace falta el permiso de los dos.", "Al marcar la casilla aceptan que este chat se cuente en este dispositivo."],
        ], [
          ["We do not process your data.", "Your messages and names never reach us. We can't see them, we don't store them and we don't share them."],
          ["Counting happens on this device, with the internet off.", "Your own browser reads the file. It isn't uploaded to the site or sent to an AI."],
          ["No copy stays on the site.", "Messages are erased when the result appears. When the internet comes back, the result is erased too and the home page opens. The file you exported stays on your device until you delete it."],
          ["Only you can share the report card.", "Unless you share it, nobody else can see the result."],
          ["Both of you must agree.", "By ticking the box, you agree to this chat being counted on this device."],
        ]).map(([t, d]) => h("li", {}, h("strong", {}, t), h("span", {}, d))))),
      h("label", { className: "check panel" }, tick, h("span", {}, L("İkimizin de haberi var ve kabul ediyoruz.", "Los dos lo sabemos y estamos de acuerdo.", "We both know about this and we agree."))), err,
      stack(btn(L("Devam et", "Continuar", "Continue"), () => {
        if (!tick.checked) { err.textContent = L("Devam etmek için kutuyu birlikte işaretleyin.", "Marquen la casilla juntos para continuar.", "Tick the box together to continue."); tick.focus(); return; }
        done();
      }, "main"), btn(L("Geri", "Volver", "Back"), back, "ghost")),
    ];
  }, { mode: "chat" });
}
