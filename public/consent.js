// The export guide and the privacy agreement on the WhatsApp page.
// Names and signatures live in this module's memory only: nothing here stores or sends them.
import { cleanName } from "./core.js";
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

const empty = () => [0, 1].map(() => ({ name: "", strokes: [], typed: false }));
let people = empty();
export const forget = () => { people = empty(); };

function paint(canvas, person, color) {
  const w = canvas.width, hh = canvas.height, c = canvas.getContext("2d");
  c.clearRect(0, 0, w, hh);
  if (person.typed) {
    c.fillStyle = color; c.textAlign = "center"; c.textBaseline = "middle";
    c.font = `italic 700 ${Math.min(hh * 0.42, (w * 1.5) / Math.max(4, person.name.length))}px "Snell Roundhand","Segoe Script",cursive`;
    c.fillText(cleanName(person.name), w / 2, hh / 2);
    return;
  }
  c.strokeStyle = color; c.lineWidth = w / 110; c.lineCap = c.lineJoin = "round";
  for (const s of person.strokes) { c.beginPath(); s.forEach(([x, y], i) => c[i ? "lineTo" : "moveTo"](x * w, y * hh)); c.stroke(); }
}
// A dot or a slip of the finger is not a signature.
const drawn = (p) => p.strokes.reduce((sum, s) => sum + s.reduce((d, q, i) => d + (i ? Math.hypot(q[0] - s[i - 1][0], (q[1] - s[i - 1][1]) * 0.4) : 0), 0), 0) > 0.25;
const signed = (p) => cleanName(p.name) && (p.typed || drawn(p));
const INK = ["#d92c1c", "#3d5afe"];
const pad = (person, i, label) => { const c = h("canvas", { width: 900, height: 360 }); c.setAttribute("role", "img"); c.setAttribute("aria-label", label); paint(c, person, INK[i]); return c; };

export function agreement(done, back) {
  go(() => {
    const err = h("p", { className: "err", role: "alert" });
    const block = (person, i) => {
      const canvas = pad(person, i, L(`${i + 1}. imza alanı`, `Firma ${i + 1}`, `Signature area ${i + 1}`));
      const redraw = () => { paint(canvas, person, INK[i]); err.textContent = ""; };
      let line = null;
      const at = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
      canvas.onpointerdown = (e) => { if (line) return; e.preventDefault(); canvas.setPointerCapture(e.pointerId); person.typed = false; typed.checked = false; line = [at(e)]; person.strokes.push(line); redraw(); };
      canvas.onpointermove = (e) => { if (line) { line.push(at(e)); redraw(); } };
      canvas.onpointerup = canvas.onpointercancel = () => { line = null; };
      const name = h("input", { type: "text", maxLength: 24, autocomplete: "off", value: person.name, oninput: () => { person.name = name.value; redraw(); } });
      const typed = h("input", { type: "checkbox", checked: person.typed, onchange: () => { person.typed = typed.checked; person.strokes = []; redraw(); } });
      return h("div", { className: "sign" },
        h("label", {}, h("span", { className: i ? "dot b" : "dot" }, L(` ${i + 1}. kişinin adı`, ` Nombre ${i + 1}`, ` Name of person ${i + 1}`)), name),
        h("div", { className: "pad" }, canvas, h("span", {}, L("Parmağınla imzala", "Firma con el dedo", "Sign with your finger")), btn(L("Temizle", "Borrar", "Clear"), () => { person.strokes = []; person.typed = typed.checked = false; redraw(); })),
        h("label", { className: "check small" }, typed, L("Çizmek yerine adımla imzala", "Firmar con mi nombre", "Sign with my name instead of drawing")));
    };
    return [
      h("h1", {}, L("Önce ikiniz de imzalayın", "Primero firman los dos", "Both of you need to sign first")),
      h("div", { className: "panel" }, h("h3", {}, L("Gizlilik sözleşmesi", "Acuerdo de privacidad", "Privacy agreement")),
        h("ol", { className: "terms" }, L([
          ["Verileriniz tarafımızca işlenmez.", "Mesajlarınız, isimleriniz ve imzalarınız bize ulaşmaz. Göremeyiz, kaydetmeyiz, kimseyle paylaşmayız."],
          ["Sayım bu telefonda, internet kapalıyken yapılır.", "Dosyayı kendi tarayıcınız okur. Siteye yüklenmez, yapay zekâya gönderilmez."],
          ["Sitede kopya kalmaz.", "Mesajlar sonuç çıkınca, sayılar ve imzalar sayfa kapanınca silinir. Dışa aktardığınız dosya telefonunuzda kalır, onu siz silersiniz."],
          ["Karneyi yalnızca siz paylaşabilirsiniz.", "Siz paylaşmadıkça sonucu başka kimse göremez."],
          ["İkinizin de onayı gerekir.", "İmzalayarak bu sohbetin bu telefonda sayılmasını kabul edersiniz."],
        ], [
          ["No tratamos sus datos.", "Sus mensajes, nombres y firmas no nos llegan. No los vemos, guardamos ni compartimos."],
          ["Se cuenta en este móvil y sin internet.", "Su propio navegador lee el archivo. No se sube ni se envía a una IA."],
          ["No queda copia en el sitio.", "Los mensajes se borran al salir el resultado; los números y las firmas, al cerrar la página. El archivo exportado sigue en su móvil hasta que lo borren."],
          ["Solo ustedes pueden compartir el boletín.", "Si no lo comparten, nadie más ve el resultado."],
          ["Hace falta el permiso de los dos.", "Al firmar aceptan que este chat se cuente en este móvil."],
        ], [
          ["We do not process your data.", "Your messages, names and signatures never reach us. We can't see them, we don't store them and we don't share them."],
          ["Counting happens on this phone, with the internet off.", "Your own browser reads the file. It isn't uploaded to the site or sent to an AI."],
          ["No copy stays on the site.", "Messages are erased when the result appears; numbers and signatures when the page closes. The file you exported stays on your phone until you delete it."],
          ["Only you can share the report card.", "Unless you share it, nobody else can see the result."],
          ["Both of you must agree.", "By signing, you agree to this chat being counted on this phone."],
        ]).map(([t, d]) => h("li", {}, h("strong", {}, t), h("span", {}, d))))),
      ...people.map(block), err,
      stack(btn(L("İmzaladık, devam et", "Firmado, continuar", "We've signed, continue"), () => {
        const [a, b] = people.map((p) => cleanName(p.name));
        if (!people.every(signed)) { err.textContent = L("İkinizin de adı ve imzası gerekiyor.", "Faltan el nombre y la firma de ambos.", "Both names and both signatures are needed."); return; }
        if (a === b) { err.textContent = L("İki isim farklı olsun.", "Usen dos nombres distintos.", "Use two different names."); return; }
        done();
      }, "main"), btn(L("Geri", "Volver", "Back"), back, "ghost")),
      mute(L("İmzalar kaydedilmediği için bu sözleşme resmî belge yerine geçmez.", "Como las firmas no se guardan, este acuerdo no es un documento oficial.", "Signatures aren't stored, so this agreement is not an official document."), true),
    ];
  }, { mode: "chat" });
}
export const signatures = () => h("div", { className: "panel signed" }, h("h3", {}, L("Sözleşme imzalandı", "Acuerdo firmado", "Agreement signed")),
  h("div", {}, people.map((p, i) => h("figure", {}, pad(p, i, L(`${cleanName(p.name)} imzaladı`, `Firmado por ${cleanName(p.name)}`, `${cleanName(p.name)} signed`)), h("figcaption", {}, cleanName(p.name))))));
