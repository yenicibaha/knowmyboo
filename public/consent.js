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

const steps = {
  iphone: () => [
    [L("Sohbeti aç, üstteki isme dokun.", "Abre el chat y toca el nombre arriba.", "Open the chat and tap the name at the top."), phone(...bar(L("Sevgilim", "Mi amor", "My love")), ...lines(44, 4), tap(94, 18))],
    [L("En alta in, “Sohbeti dışa aktar”a dokun.", "Baja hasta el final y toca “Exportar chat”.", "Scroll to the bottom and tap “Export chat”."), phone(...lines(14, 3), ...menu(76, [L("Sohbeti dışa aktar", "Exportar chat", "Export chat"), L("Sohbeti temizle", "Vaciar chat", "Clear chat")], 0), tap(100, 86))],
    [L("“Medyasız”ı seç. Fotoğraflar dosyaya girmez.", "Elige “Sin archivos”. Las fotos no se incluyen.", "Choose “Without media”. Photos stay out of the file."), phone(...lines(14, 3), ...menu(76, [L("Medyayı ekle", "Adjuntar archivos", "Attach media"), L("Medyasız", "Sin archivos", "Without media")], 1), tap(100, 109))],
    [L("“Dosyalar'a Kaydet”e dokun, “iPhone'umda”yı seç.", "Toca “Guardar en Archivos” y elige “En mi iPhone”.", "Tap “Save to Files” and choose “On My iPhone”."), phone(...lines(14, 3), ...menu(76, [L("Dosyalar'a Kaydet", "Guardar en Archivos", "Save to Files"), L("iPhone'umda", "En mi iPhone", "On My iPhone")], 0), tap(100, 86))],
  ],
  android: () => [
    [L("Sohbeti aç, sağ üstteki üç noktaya dokun.", "Abre el chat y toca los tres puntos.", "Open the chat and tap the three dots at the top right."), phone(...bar(L("Sevgilim", "Mi amor", "My love")), ...[12, 18, 24].map((y) => svg("circle", { cx: 103, cy: y, r: 1.8, fill: "#1a1030" })), ...lines(44, 4), tap(103, 18))],
    [L("“Diğer”e, sonra “Sohbeti dışa aktar”a dokun.", "Toca “Más” y luego “Exportar chat”.", "Tap “More”, then “Export chat”."), phone(...lines(14, 3), ...menu(76, [L("Diğer", "Más", "More"), L("Sohbeti dışa aktar", "Exportar chat", "Export chat")], 1), tap(100, 109))],
    [L("“Medyasız”ı seç. Fotoğraflar dosyaya girmez.", "Elige “Sin archivos”. Las fotos no se incluyen.", "Choose “Without media”. Photos stay out of the file."), phone(...lines(14, 3), ...menu(76, [L("Medyasız", "Sin archivos", "Without media"), L("Medyayı ekle", "Incluir archivos", "Attach media")], 0), tap(100, 86))],
    [L("Açılan listeden dosya uygulamanı seç ve telefonuna kaydet.", "Elige tu app de archivos y guárdalo en el móvil.", "Pick your files app from the list and save it to your phone."), phone(...lines(14, 3), ...menu(76, [L("Dosyalar", "Archivos", "Files"), L("Bu telefon", "Este móvil", "This phone")], 0), tap(100, 86))],
  ],
};
let system = /Android/i.test(navigator.userAgent) ? "android" : "iphone";
export function guide() {
  const root = h("section", { className: "guide" });
  const draw = () => {
    const tab = (id, name) => { const b = btn(name, () => { system = id; draw(); root.querySelector(`.tabs button:nth-child(${id === "iphone" ? 1 : 2})`).focus(); }, system === id ? "on" : ""); b.ariaPressed = String(system === id); return b; };
    root.replaceChildren(h("h2", {}, L("Dosyayı WhatsApp'tan al", "Saca el archivo de WhatsApp", "Get the file from WhatsApp")), h("div", { className: "tabs" }, tab("iphone", "iPhone"), tab("android", "Android")),
      h("ol", { className: "how" }, steps[system]().map(([text, picture]) => h("li", {}, picture, h("span", {}, text)))),
      mute(L("Menü adları WhatsApp sürümüne göre biraz değişebilir. Dosyayı kimseye gönderme, yalnızca telefonuna kaydet.", "Los nombres pueden variar según la versión. No envíes el archivo a nadie, solo guárdalo.", "Menu names can vary a little between WhatsApp versions. Don't send the file to anyone, just save it to your phone."), true));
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
      h("h1", {}, L("Önce birlikte okuyun", "Primero lean esto juntos", "Read this together first")),
      h("div", { className: "panel" }, h("h3", {}, L("Gizlilik sözleşmesi", "Acuerdo de privacidad", "Privacy agreement")),
        h("ol", { className: "terms" }, L([
          ["Verileriniz tarafımızca işlenmez.", "Mesajlarınız ve isimleriniz bize ulaşmaz. Göremeyiz, kaydetmeyiz, kimseyle paylaşmayız."],
          ["Sayım bu telefonda, internet kapalıyken yapılır.", "Dosyayı kendi tarayıcınız okur. Siteye yüklenmez, yapay zekâya gönderilmez."],
          ["Sitede kopya kalmaz.", "Mesajlar sonuç çıkınca silinir. İnternet açılınca sonuç da silinir ve ana sayfa açılır. Dışa aktardığınız dosya telefonunuzda kalır, onu siz silersiniz."],
          ["Karneyi yalnızca siz paylaşabilirsiniz.", "Siz paylaşmadıkça sonucu başka kimse göremez."],
          ["İkinizin de onayı gerekir.", "Kutuyu işaretleyerek bu sohbetin bu telefonda sayılmasını kabul edersiniz."],
        ], [
          ["No tratamos sus datos.", "Sus mensajes y nombres no nos llegan. No los vemos, guardamos ni compartimos."],
          ["Se cuenta en este móvil y sin internet.", "Su propio navegador lee el archivo. No se sube ni se envía a una IA."],
          ["No queda copia en el sitio.", "Los mensajes se borran al salir el resultado. Al volver internet se borra también el resultado y se abre la página principal. El archivo exportado sigue en su móvil hasta que lo borren."],
          ["Solo ustedes pueden compartir el boletín.", "Si no lo comparten, nadie más ve el resultado."],
          ["Hace falta el permiso de los dos.", "Al marcar la casilla aceptan que este chat se cuente en este móvil."],
        ], [
          ["We do not process your data.", "Your messages and names never reach us. We can't see them, we don't store them and we don't share them."],
          ["Counting happens on this phone, with the internet off.", "Your own browser reads the file. It isn't uploaded to the site or sent to an AI."],
          ["No copy stays on the site.", "Messages are erased when the result appears. When the internet comes back, the result is erased too and the home page opens. The file you exported stays on your phone until you delete it."],
          ["Only you can share the report card.", "Unless you share it, nobody else can see the result."],
          ["Both of you must agree.", "By ticking the box, you agree to this chat being counted on this phone."],
        ]).map(([t, d]) => h("li", {}, h("strong", {}, t), h("span", {}, d))))),
      h("label", { className: "check panel" }, tick, h("span", {}, L("İkimizin de haberi var ve kabul ediyoruz.", "Los dos lo sabemos y estamos de acuerdo.", "We both know about this and we agree."))), err,
      stack(btn(L("Devam et", "Continuar", "Continue"), () => {
        if (!tick.checked) { err.textContent = L("Devam etmek için kutuyu birlikte işaretleyin.", "Marquen la casilla juntos para continuar.", "Tick the box together to continue."); tick.focus(); return; }
        done();
      }, "main"), btn(L("Geri", "Volver", "Back"), back, "ghost")),
    ];
  }, { mode: "chat" });
}
