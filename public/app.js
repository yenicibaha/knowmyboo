import { YEAR, METRICS, fill, cleanName, encodeLink, decodeLink, score, verdict, parseChat, pickPair, analyze, readExport, demoChat } from "./core.js";
import { MODES } from "./content.js";
import { drawCard } from "./card.js";
import { Room } from "./live.js";
import * as music from "./music.js";

const $ = (id) => document.getElementById(id);
const app = $("app"), toastEl = $("toast"), sheet = $("sheet");
const ON_WHATSAPP = location.pathname.startsWith("/whatsapp");
const BG = { karne: "#ffd84d", daily: "#bfebcf", love: "#ffc3d3", travel: "#b5e1ff", future: "#dccfff", night: "#1a1030", chat: "#d9f26e" };

let lang = localStorage.getItem("lang") ?? (navigator.language.startsWith("es") ? "es" : "tr");
const L = (tr, es) => (lang === "es" ? es : tr);
const P = (pair) => L(...pair);
const num = (n) => n.toLocaleString(L("tr-TR", "es-ES"));
const pctText = (n) => L(`%${n}`, `${n}%`);

// Anonymous event counter: sends only a fixed word, never names, answers or modes.
// The WhatsApp page never calls it, and its CSP blocks connections anyway.
const count = (event) => { if (!ON_WHATSAPP) navigator.sendBeacon?.(`/c/${event}`); };

// ---------------------------------------------------------------- DOM helpers

// Text always goes through text nodes, so names from links or chats can never become markup.
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (k in el) el[k] = v; else el.setAttribute(k, v);
  el.append(...kids.flat(2).filter((x) => x !== null && x !== undefined && x !== false));
  return el;
}
function svg(tag, attrs, ...kids) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...kids); return el;
}
const btn = (text, onclick, className = "") => h("button", { type: "button", onclick, className }, text);
const stack = (...kids) => h("div", { className: "stack" }, ...kids);
const mute = (text, small) => h("p", { className: small ? "mute small" : "mute" }, text);

let redraw = () => {};
function go(render, { mode = "", wide = false, keep = false } = {}) {
  redraw = () => {
    document.body.dataset.mode = mode;
    document.querySelector("meta[name=theme-color]").content = BG[mode] ?? "#ffffff";
    app.className = wide ? "wide" : "";
    app.replaceChildren(...[render()].flat(2).filter(Boolean));
  };
  redraw();
  if (keep) return;
  scrollTo(0, 0);
  const t = app.querySelector("h1,h2");
  if (t) { t.tabIndex = -1; t.focus({ preventScroll: true }); }
}
let toastTimer;
function toast(t) { toastEl.textContent = t; clearTimeout(toastTimer); toastTimer = setTimeout(() => (toastEl.textContent = ""), 3500); }

function venn(text, overlap, from) {
  const el = h("div", { className: "venn" }, h("i"), h("i"), h("b", { className: text.length > 4 ? "long" : "" }, text));
  el.style.setProperty("--d", 1 - (from ?? overlap));
  if (from !== undefined) setTimeout(() => el.style.setProperty("--d", 1 - overlap), 60);
  return el;
}
const who = (a, b) => h("p", { className: "who" }, h("span", {}, a), h("span", {}, b));
function progress(f) { const i = h("i"); i.style.width = `${Math.max(3, f * 100)}%`; return h("div", { className: "bar", ariaHidden: "true" }, i); }

// Every mode is a different relation between the same two circles.
const GLYPHS = {
  karne: [[18, 20, 13], [46, 44, 13]], daily: [[22, 32, 17], [42, 32, 17]], love: [[26, 32, 21], [38, 32, 21]],
  travel: [[13, 50, 9], [42, 24, 18]], future: [[17, 47, 11], [40, 27, 22]], night: [[30, 34, 24], [41, 25, 20]], chat: [[20, 26, 15], [43, 38, 18]],
};
function glyph(id) {
  const [[x, y, r], [X, Y, R]] = GLYPHS[id], extra = { karne: "M46 11 18 53", travel: "M17 40C20 30 24 26 28 25" }[id];
  return svg("svg", { viewBox: "0 0 64 64", class: "glyph", "aria-hidden": "true" },
    ...(id === "chat" ? [svg("path", { d: "M7 32 5 47 20 40Z", fill: "#ff4b3a" }), svg("path", { d: "M58 46 61 61 44 55Z", fill: "#3d5afe" })] : []),
    svg("circle", { cx: x, cy: y, r, fill: "#ff4b3a" }), svg("circle", { cx: X, cy: Y, r: R, fill: "#3d5afe", class: id === "night" ? "blend s" : "blend" }),
    ...(extra ? [svg("path", { d: extra, fill: "none", stroke: "#1a1030", "stroke-width": id === "karne" ? 6 : 3.5, "stroke-linecap": "round", "stroke-dasharray": id === "travel" ? "1 7" : "none" })] : []));
}

// ---------------------------------------------------------------- Sharing

const linkFor = (kind, data) => `${location.origin}/#${kind}=${encodeLink(data)}`;
async function sendLink(text, url) {
  if (navigator.share) {
    try { return await navigator.share({ text, url }); } catch (e) { if (e.name === "AbortError") return; }
  }
  try { await navigator.clipboard.writeText(`${text} ${url}`); toast(L("Link kopyalandı", "Enlace copiado")); }
  catch { prompt(L("Linki kopyala:", "Copia el enlace:"), url); }
}
async function shareCard(card) {
  const blob = await drawCard({ ...card, host: location.host });
  const file = new File([blob], "yuzde-kac-biz.png", { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try { return await navigator.share({ files: [file] }); } catch (e) { if (e.name === "AbortError") return; }
  }
  const url = URL.createObjectURL(blob);
  h("a", { href: url, download: file.name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  toast(L("Kart indirildi", "Tarjeta descargada"));
}

// ---------------------------------------------------------------- Home

const modeTiles = (pick) => Object.entries(MODES).map(([id, m]) => {
  const b = h("button", { type: "button", className: id === "night" ? "tile dark" : "tile", onclick: () => pick(id) },
    glyph(id), h("div", {}, h("h3", {}, P(m.name)), h("span", {}, P(m.desc))));
  b.style.setProperty("--c", BG[id]); return b;
});

function home() {
  if (ON_WHATSAPP) return location.assign("/");
  history.replaceState(null, "", "/");
  go(() => {
    const code = h("input", { type: "text", maxLength: 4, placeholder: L("Oda kodu", "Código"), ariaLabel: L("Oda kodu", "Código de sala"), autocomplete: "off", autocapitalize: "characters", spellcheck: false });
    const chat = h("button", { type: "button", className: "tile chat", onclick: () => location.assign("/whatsapp") }, glyph("chat"),
      h("div", {}, h("h3", {}, L("WhatsApp gerçeği söylesin", "Que WhatsApp diga la verdad")), h("span", {}, L("Kim trip atıyor, kim geç yazıyor? Mesajlar telefonundan çıkmaz.", "¿Quién hace drama, quién tarda? Los mensajes no salen de tu móvil."))));
    chat.style.setProperty("--c", BG.chat);
    return [
      h("section", { className: "hero" }, venn(L("%?", "?%"), 0.5),
        h("div", {}, h("h1", {}, L("Yüzde kaç biz?", "¿Qué tan iguales somos?")),
          mute(L("Aynı soruları ayrı ayrı cevaplayın. Ne kadar aynı düşünürseniz daireler o kadar iç içe geçer.", "Respondan lo mismo por separado. Cuanto más coincidan, más se unen los círculos.")),
          h("form", { className: "join", onsubmit: (e) => { e.preventDefault(); const c = code.value.trim().toUpperCase(); if (c.length === 4) joinScreen(c); else { toast(L("Kod 4 haneli", "El código tiene 4 letras")); code.focus(); } } },
            code, h("button", {}, L("Katıl", "Entrar"))))),
      h("h2", {}, L("Bir mod seç", "Elige un modo")),
      h("div", { className: "tiles" }, modeTiles(setup), chat),
      mute(L("Üyelik yok. Cevaplarınızı saklamıyoruz, yalnızca kaç kez oynandığını anonim olarak sayıyoruz.", "Sin registro. No guardamos sus respuestas, solo contamos partidas de forma anónima."), true),
    ];
  }, { wide: true });
}

// Night mode opens only after an explicit 18+ confirmation on each phone.
let adult = false;
function gate(mode, next) {
  if (mode !== "night" || adult) return next();
  go(() => [
    h("h1", {}, L("Bu mod 18+", "Este modo es 18+")),
    mute(L("Sorular cinsellik ve tutku hakkında. İkiniz de istiyorsanız devam edin, istemediğiniz soruda durabilirsiniz.", "Las preguntas hablan de sexo y pasión. Sigan solo si ambos quieren; pueden parar cuando quieran.")),
    stack(btn(L("18 yaşından büyüğüm, devam", "Soy mayor de 18, seguir"), () => { adult = true; next(); }, "main"), btn(L("Başka mod seç", "Elegir otro modo"), () => { closeRoom(); home(); }, "ghost")),
  ], { mode });
}

function setup(mode) {
  gate(mode, () => go(() => {
    const m = MODES[mode];
    return [
      venn(String(m.questions.length), 0.55),
      h("h1", {}, P(m.name)), mute(P(m.desc)),
      stack(
        btn(L("İki telefonda canlı oyna", "Jugar en vivo con dos móviles"), () => nameScreen(mode), "main"),
        btn(L("Tek telefonda sırayla oyna", "Jugar por turnos en un móvil"), () => namesScreen(mode, false)),
        mode !== "night" && btn(L("Cevapla, linkini gönder", "Responder y enviar enlace"), () => namesScreen(mode, true)),
        btn(L("Modlara dön", "Volver a los modos"), home, "ghost")),
      mode === "night" && mute(L("Gece cevapları özel kalsın diye bu modda link ile oynama yok.", "Para proteger sus respuestas, este modo no se juega por enlace."), true),
    ];
  }, { mode }));
}

const nameInput = (value = "", auto = "off") => h("input", { type: "text", maxLength: 24, autocomplete: auto, value });
const errorLine = () => h("p", { className: "err", role: "alert" });

function namesScreen(mode, byLink) {
  go(() => {
    const a = nameInput(localStorage.getItem("name") ?? "", "given-name"), b = nameInput(), err = errorLine();
    return [h("h2", {}, L("Kimler oynuyor?", "¿Quiénes juegan?")), h("form", {
      className: "stack", noValidate: true,
      onsubmit: (e) => {
        e.preventDefault();
        const A = cleanName(a.value), B = cleanName(b.value);
        if (!A || !B) { err.textContent = L("İki ismi de yaz.", "Escribe los dos nombres."); (A ? b : a).focus(); return; }
        if (A.toLocaleLowerCase("tr") === B.toLocaleLowerCase("tr")) { err.textContent = L("İsimler farklı olsun, yoksa kim kimdir karışır.", "Usen nombres distintos para no confundirse."); b.focus(); return; }
        localStorage.setItem("name", A); count("start");
        quiz({ m: mode, a: A, b: B }, 0, (x) => handOff({ v: 1, m: mode, a: A, b: B, x }, byLink));
      },
    }, h("label", {}, L("Senin adın", "Tu nombre"), a), h("label", {}, L("Partnerinin adı", "Nombre de tu pareja"), b), err, h("button", { className: "main" }, L("Başla", "Empezar")))];
  }, { mode });
}

// ---------------------------------------------------------------- Taking turns, by link or on one phone

const optionButton = (text, i, onclick, cls = "") => h("button", { type: "button", className: `opt ${cls}`, onclick }, h("em", {}, "ABCD"[i]), h("span", {}, text));

function quiz(d, seat, done, answers = []) {
  const qs = MODES[d.m].questions, i = answers.length;
  if (i === qs.length) return done(answers);
  let locked = false;
  go(() => [
    h("div", { className: "top" }, h("span", { className: seat ? "dot b" : "dot" }, ` ${seat ? d.b : d.a}`), h("span", {}, `${i + 1} / ${qs.length}`)),
    progress(i / qs.length),
    h("h2", {}, fill(P(qs[i].q), d.a, d.b)),
    h("div", { className: "opts" }, qs[i].o.map((o, n) => optionButton(fill(P(o), d.a, d.b), n, (e) => {
      if (locked) return; locked = true;
      e.currentTarget.classList.add(seat ? "b" : "a");
      setTimeout(() => quiz(d, seat, done, [...answers, n]), 220);
    }))),
    i > 0 && stack(btn(L("Önceki soru", "Pregunta anterior"), () => quiz(d, seat, done, answers.slice(0, -1)), "ghost")),
  ], { mode: d.m });
}

function handOff(d, byLink) {
  go(() => byLink ? [
    venn("½", 0.15), h("h2", {}, L(`Sıra şu kişide: ${d.b}`, `Turno de ${d.b}`)),
    mute(L("Senin yarın hazır. Sonuç, ikiniz de bitirince açılıyor.", "Tu mitad está lista. El resultado se abre cuando terminen los dos.")),
    stack(btn(L("Linki gönder", "Enviar enlace"), () => { count("send"); sendLink(L("Yarısını ben doldurdum, sıra sende. Yüzde kaç biz?", "Ya respondí mi mitad, te toca. ¿Qué tan iguales somos?"), linkFor("oyna", d)); }, "main"),
      btn(L("Yan yanayız, telefonu veriyorum", "Estamos juntos, le paso el móvil"), () => partner(d), "ghost")),
    mute(L("Cevapların linkin içinde taşınır. Yalnızca partnerine gönder.", "Tus respuestas viajan dentro del enlace. Envíalo solo a tu pareja."), true),
  ] : [venn("½", 0.15), h("h2", {}, L(`Telefonu ver: ${d.b}`, `Pásale el móvil a ${d.b}`)), mute(L("Önceki cevaplar gizli. Bakmak yok.", "Las respuestas anteriores están ocultas. Sin mirar.")),
    stack(btn(L("Telefon bende, başla", "Lo tengo, empezar"), () => quiz(d, 1, (y) => { count("finish"); result({ ...d, y }); }), "main"))], { mode: d.m });
}
function partner(d) {
  go(() => [
    venn("½", 0.15), h("h1", {}, L(`Merhaba ${d.b}`, `Hola ${d.b}`)),
    h("p", {}, L(`${d.a} yarısını doldurdu: ${P(MODES[d.m].name)}, ${MODES[d.m].questions.length} soru. Aynı soruları sen de cevapla. Hile yapma, sonunda belli oluyor.`,
      `${d.a} ya respondió: ${P(MODES[d.m].name)}, ${MODES[d.m].questions.length} preguntas. Responde las mismas. Sin trampas, al final se nota.`)),
    stack(btn(L("Başla", "Empezar"), () => quiz(d, 1, (y) => { count("finish"); result({ ...d, y, fresh: true }); }), "main")),
  ], { mode: d.m });
}

// ---------------------------------------------------------------- Live room

let room = null, shown = "";
function closeRoom() { room?.leave(); room = null; shown = ""; }

function nameScreen(mode) {
  liveForm(mode, L("Adın ne?", "¿Cómo te llamas?"), L("Oda kur", "Crear sala"), (name) => Room.create(name, mode, drawRoom));
}
function joinScreen(code) {
  liveForm("", L(`${code} odasına gir`, `Entrar a la sala ${code}`), L("Odaya gir", "Entrar"), (name) => Room.join(code, name, drawRoom));
}
function liveForm(mode, title, action, connect) {
  go(() => {
    const name = nameInput(localStorage.getItem("name") ?? "", "given-name"), err = errorLine(), submit = h("button", { className: "main" }, action);
    return [h("h2", {}, title), h("form", {
      className: "stack", noValidate: true,
      onsubmit: async (e) => {
        e.preventDefault();
        const n = cleanName(name.value);
        if (!n) { err.textContent = L("Adını yaz.", "Escribe tu nombre."); name.focus(); return; }
        localStorage.setItem("name", n); submit.disabled = true; err.textContent = "";
        try { closeRoom(); const r = await connect(n); room = r; count("live"); drawRoom(r); }
        catch (x) {
          submit.disabled = false;
          err.textContent = { 404: L("Bu kodla açık oda yok. Kodu kontrol et.", "No hay sala con ese código. Revísalo."), 409: L("Bu oda dolu. Yeni bir oda kurun.", "La sala está llena. Creen otra."), 429: L("Çok fazla deneme oldu. Bir dakika sonra dene.", "Demasiados intentos. Prueba en un minuto.") }[x.status]
            || L("Bağlanamadık. İnternetini kontrol edip tekrar dene.", "No pudimos conectar. Revisa tu internet.");
        }
      },
    }, h("label", {}, L("Partnerin bu ismi görecek", "Tu pareja verá este nombre"), name), err, submit, btn(L("Vazgeç", "Cancelar"), home, "ghost"))];
  }, { mode });
}

function drawRoom(r) {
  if (r !== room) return;
  const s = r.state, me = r.me, you = 1 - me;
  const names = s.names.map((n, i) => n || (i === me ? r.name : L("Partnerin", "Tu pareja")));
  if (r.gone) { room = null; shown = ""; return go(() => [h("h2", {}, L("Oda kapandı", "La sala se cerró")), mute(L("Uzun süre boş kaldı ya da bağlantı koptu. Yeni bir oda kurabilirsiniz.", "Estuvo inactiva o se perdió la conexión. Pueden crear otra.")), stack(btn(L("Modlara dön", "Volver a los modos"), home, "main"))]); }
  if (s.mode === "night" && !adult) { if (shown !== "gate") { shown = "gate"; gate("night", () => { shown = ""; drawRoom(r); }); } return; }

  const qs = s.mode ? MODES[s.mode].questions : [], mine = s.picks[me][s.q], theirs = s.picks[you][s.q], away = r.peers < 2;
  // Redraw only when something visible changed, and keep the scroll position within a question.
  const spot = `${s.g}/${s.q}`, over = s.g > 0 && s.q >= qs.length;
  const key = over ? `${spot}|over` : [spot, mine, theirs, away, ...names, r.key ? 1 : 0].join("|");
  if (key === shown) return;
  const keep = shown.split("|")[0] === spot && s.g > 0 && !(mine !== undefined && theirs !== undefined);
  shown = key;
  const say = (m) => r.send(m);

  if (!s.g) return go(() => me === 0 && !r.key ? [
    venn("½", 0.1), h("h2", { className: "center" }, L("Partnerin bekleniyor", "Esperando a tu pareja")),
    h("p", { className: "code" }, r.code),
    stack(btn(L("Daveti gönder", "Enviar invitación"), () => sendLink(L(`Odaya gel, kod ${r.code}. Yüzde kaç biz?`, `Entra a la sala, código ${r.code}. ¿Qué tan iguales somos?`), `${location.origin}/#oda=${r.code}`), "main"), btn(L("Vazgeç", "Cancelar"), () => { closeRoom(); home(); }, "ghost")),
    mute(L("Davet linkine dokunsun ya da ana sayfada bu kodu yazsın. WhatsApp'a geçip dönebilirsin, oda açık kalır.", "Que abra el enlace o escriba este código en la página principal. Puedes ir a WhatsApp y volver."), true),
  ] : [venn("½", 0.3), h("h2", { className: "center" }, L("Bağlanıyor", "Conectando"))], { mode: r.first ?? "" });

  if (over) {
    if (me === 0) count("finish");
    return result({ m: s.mode, a: names[0], b: names[1], x: s.picks[0], y: s.picks[1], again: () => go(() => [
      h("h2", {}, L("Sıradaki mod?", "¿Siguiente modo?")), mute(L("İkinizin ekranında birden başlar.", "Empieza en las dos pantallas.")),
      h("div", { className: "tiles" }, modeTiles((id) => say({ t: "start", g: s.g + 1, mode: id })))]) });
  }

  const { q, o } = qs[s.q], T = (n) => fill(P(o[n]), ...names), both = mine !== undefined && theirs !== undefined, same = mine === theirs;
  const seat = (i) => {
    const done = s.picks[i][s.q] !== undefined;
    return h("div", { className: `seat ${i ? "b" : ""} ${done ? "done" : ""}` }, h("div", {}, names[i], h("small", {}, i === you && away ? L("bağlantı koptu", "sin conexión") : done ? L("seçti", "listo") : L("düşünüyor", "pensando"))));
  };
  go(() => [
    h("div", { className: "top" }, h("span", {}, P(MODES[s.mode].name)), h("span", {}, `${s.q + 1} / ${qs.length}`)),
    progress(s.q / qs.length),
    h("div", { className: "seats" }, seat(0), seat(1)),
    away && h("p", { className: "note small" }, L("Partnerin şu an bağlı değil. Dönünce kaldığınız yerden devam edersiniz.", "Tu pareja no está conectada. Seguirán donde quedaron.")),
    h("h2", {}, fill(P(q), ...names)),
    both ? h("div", { className: "reveal" },
      venn(ANIMALS[s.q % ANIMALS.length][0], same ? 0.92 : 0, 0.4),
      h("h3", { className: "center" }, same ? L("Aynı cevap!", "¡Coinciden!") : L("Ayrı düştünüz", "No coinciden")),
      h("p", { className: "mute center" }, same ? L(`Bu sorunun ruhu: ${ANIMALS[s.q % 10][1]}`, `Espíritu de esta pregunta: ${ANIMALS[s.q % 10][2]}`) : L("Neden bunu seçtiğinizi konuşun, sonra geçin.", "Hablen de por qué, y luego sigan.")),
      h("div", { className: "said" }, [0, 1].map((i) => h("div", {}, h("strong", { className: i ? "dot b" : "dot" }, names[i]), T(s.picks[i][s.q])))),
      btn(s.q + 1 === qs.length ? L("Sonucu gör", "Ver resultado") : L("Sıradaki soru", "Siguiente pregunta"), (e) => { e.currentTarget.disabled = true; say({ t: "next", g: s.g, q: s.q }); }, "main"))
    : h("div", { className: "opts" }, o.map((_, n) => {
      const b = optionButton(T(n), n, () => { const m = { t: "pick", g: s.g, q: s.q, n }; r.apply(me, m); say(m); }, mine === n ? "ab"[me] : "");
      b.disabled = mine !== undefined; return b;
    })),
  ], { mode: s.mode, keep });
}

const ANIMALS = [["🦁", "Cesur Aslan", "León Valiente"], ["🐬", "Uyumlu Yunus", "Delfín Armonioso"], ["🦊", "Kurnaz Tilki", "Zorro Astuto"], ["🐼", "Huzurlu Panda", "Panda Pacífico"], ["🐺", "Sadık Kurt", "Lobo Leal"],
  ["🦉", "Bilge Baykuş", "Búho Sabio"], ["🦢", "Zarif Kuğu", "Cisne Elegante"], ["🐆", "Tutkulu Panter", "Pantera Apasionada"], ["🦅", "Özgür Kartal", "Águila Libre"], ["🦋", "Büyülü Kelebek", "Mariposa Mágica"]];

// ---------------------------------------------------------------- Result

const random = (list) => list[Math.floor(Math.random() * list.length)];
// The reading is assembled on the phone from the couple's own answers. No AI service sees them.
function fortune(d, pct) {
  const qs = MODES[d.m].questions, at = d.x.map((v, i) => i), Q = (i) => fill(P(qs[i].q), d.a, d.b), A = (i, n) => fill(P(qs[i].o[n]), d.a, d.b).replace(/\.$/, "");
  const same = at.filter((i) => d.x[i] === d.y[i]), diff = at.filter((i) => d.x[i] !== d.y[i]), out = [];
  out.push(pct >= 60 ? random([L("Fincanda iki yol var, ikisi de aynı kapıya çıkıyor.", "En la taza hay dos caminos y llevan a la misma puerta."), L("Fincanın dibinde tek bir şekil var: ikiniz aynı koltukta.", "En el fondo de la taza hay una sola figura: ustedes en el mismo sofá.")])
    : random([L("Fincanda iki yol var. Biri kestirme diyor, diğeri manzaralı.", "Hay dos caminos: uno dice atajo, el otro dice vistas."), L("Fincan biraz bulanık. Demek ki konuşacak çok şey var.", "La taza está turbia. Hay mucho de qué hablar.")]));
  if (same.length) { const i = random(same); out.push(/^\{[ab]\}$/.test(qs[i].o[d.x[i]][0]) ? L(`“${Q(i)}” sorusunda ikiniz de ${A(i, d.x[i])} dediniz. Bu konu kapanmıştır.`, `En “${Q(i)}” los dos dijeron ${A(i, d.x[i])}. Caso cerrado.`) : L(`“${A(i, d.x[i])}” konusunda aynı kafadasınız, bunu kaybetmeyin.`, `En “${A(i, d.x[i])}” piensan igual, no lo pierdan.`)); }
  if (diff.length) { const i = random(diff); out.push(L(`Ama “${Q(i)}” sorusu bu hafta yeniden açılacak. Çayı koyun.`, `Pero “${Q(i)}” volverá esta semana. Preparen té.`)); }
  out.push(random([L("Üç vakte kadar bir plan görünüyor. Bu sefer giden taraf olun.", "Se acerca un plan. Esta vez, háganlo."), L("Yakında bir sürpriz var. Yapan kişi bu yazıyı okuyan olabilir.", "Viene una sorpresa. Quizá la prepare quien lee esto."), L("Yıldızlar özür dilemeyi ilk beceren tarafa gülüyor.", "Las estrellas sonríen a quien pide perdón primero.")]));
  return out.join(" ");
}

function result(d) {
  const pct = score(d.x, d.y), v = verdict(pct), qs = MODES[d.m].questions, T = (i, n) => fill(P(qs[i].o[n]), d.a, d.b);
  let all = false, reading = fortune(d, pct), readIn = lang, first = true;
  const view = () => {
    const from = first ? 0.05 : undefined; first = false;
    if (readIn !== lang) { readIn = lang; reading = fortune(d, pct); }
    const text = h("p", {}, reading);
    const items = qs.map((q, i) => ({ i, same: d.x[i] === d.y[i] })).filter((x) => all || !x.same);
    const diffs = d.x.filter((x, i) => x !== d.y[i]).length;
    const tab = (label, value) => h("button", { type: "button", ariaPressed: String(all === value), onclick: () => { all = value; const y = scrollY; redraw(); scrollTo(0, y); } }, label);
    return [
      venn(pctText(pct), pct / 100, from), who(d.a, d.b),
      h("div", { className: "center" }, h("h1", {}, P(v.grade)), h("p", {}, P(v.line)), mute(L(`${P(MODES[d.m].name)}: ${qs.length} soruda ${qs.length - diffs} aynı cevap`, `${P(MODES[d.m].name)}: ${qs.length - diffs} de ${qs.length} iguales`), true)),
      stack(btn(L("Kartı paylaş", "Compartir tarjeta"), () => { count("share"); shareCard({ title: P(MODES[d.m].name), names: [d.a, d.b], big: pctText(pct), overlap: pct / 100, grade: P(v.grade), line: P(v.line), ask: L("Siz yüzde kaçsınız?", "¿Y ustedes?"), bg: BG[d.m], dark: d.m === "night" }); }, "main"),
        d.fresh && btn(L(`Sonucu ${d.a} ile paylaş`, `Enviar resultado a ${d.a}`), () => sendLink(L(`Sonuç geldi: ${pctText(pct)}`, `Llegó el resultado: ${pctText(pct)}`), linkFor("karne", { v: 1, m: d.m, a: d.a, b: d.b, x: d.x, y: d.y })))),
      h("section", { className: "panel" }, h("h3", {}, L("İlişki falınız", "Su lectura de pareja")), text, btn(L("Yeni fal", "Otra lectura"), () => { reading = fortune(d, pct); text.textContent = reading; })),
      h("div", { className: "tabs" }, tab(L(`Ayrıldıklarınız (${diffs})`, `Diferentes (${diffs})`), false), tab(L(`Hepsi (${qs.length})`, `Todas (${qs.length})`), true)),
      h("ul", { className: "list" }, items.length ? items.map(({ i, same }) => h("li", {}, h("b", {}, fill(P(qs[i].q), d.a, d.b)),
        same ? h("span", { className: "same" }, T(i, d.x[i])) : [h("span", { className: "dot" }, T(i, d.x[i])), h("span", { className: "dot b" }, T(i, d.y[i]))])) : h("li", {}, L("Hiç ayrılmadınız. Bu biraz ürkütücü.", "No difieren en nada. Da un poco de miedo."))),
      stack(d.again ? btn(L("Birlikte başka mod oyna", "Jugar otro modo juntos"), d.again, "main") : btn(L("Başka mod oyna", "Jugar otro modo"), home, "main"),
        d.again && btn(L("Odadan çık", "Salir de la sala"), () => { closeRoom(); home(); }, "ghost")),
    ];
  };
  go(view, { mode: d.m });
}

// ---------------------------------------------------------------- WhatsApp

function waIntro() {
  go(() => {
    const err = errorLine();
    const both = h("input", { type: "checkbox", onchange: () => (err.textContent = "") });
    const file = h("input", { type: "file", accept: ".txt,.zip,text/plain,application/zip", hidden: true, onchange: () => file.files[0] && load(() => readExport(file.files[0])) });
    const label = L("Sohbet dosyasını seç", "Elegir archivo del chat");
    const pick = btn(label, () => {
      if (!both.checked) { err.textContent = L("Önce ikinizin de istediğini onayla.", "Primero confirma que ambos quieren."); both.focus(); return; }
      file.click();
    }, "main");
    async function load(read) {
      err.textContent = ""; pick.disabled = true; pick.textContent = L("Okunuyor…", "Leyendo…");
      await new Promise((r) => setTimeout(r, 30));
      try {
        const messages = parseChat(await read()), p = pickPair(messages);
        if (!messages.length) throw new Error("empty");
        if (p.error) throw new Error(p.error);
        return waNames(messages, p.pair);
      } catch (e) {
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
    const how = (title, steps) => h("details", {}, h("summary", {}, title), h("ol", {}, steps.map((t) => h("li", {}, t))));
    return [
      h("h1", {}, L("Siz tahmin edin, mesajlar söylesin", "Adivinen, y que hablen los mensajes")),
      h("p", {}, L("Kim daha çok trip atıyor, kim geç cevap veriyor? Önce tahmin edersin, sonra sohbetiniz gerçeği gösterir.", "¿Quién hace más drama, quién tarda en responder? Primero adivinas, luego el chat dice la verdad.")),
      h("div", { className: "panel" }, h("h3", {}, L("Mesajların telefonundan çıkmaz", "Tus mensajes no salen del móvil")),
        h("p", { className: "small" }, L("Dosya bize yüklenmez, tarayıcının içinde sayılır. İnanma, dene: dosya telefonuna indiyse şimdi interneti kapat. Yine çalışır.", "El archivo no se sube; se cuenta dentro del navegador. Compruébalo: apaga internet ahora. Sigue funcionando."))),
      how(L("iPhone'da dosyayı nasıl alırım?", "¿Cómo lo exporto en iPhone?"), L(["Sohbeti aç, üstteki isme dokun.", "En altta “Sohbeti dışa aktar”ı seç.", "“Medyasız” seç.", "“Dosyalar'a Kaydet” ile kaydet."], ["Abre el chat y toca el nombre arriba.", "Abajo, elige “Exportar chat”.", "Elige “Sin archivos”.", "Guárdalo en Archivos."])),
      how(L("Android'de dosyayı nasıl alırım?", "¿Cómo lo exporto en Android?"), L(["Sohbeti aç, sağ üstteki üç noktaya dokun.", "“Diğer”, sonra “Sohbeti dışa aktar”ı seç.", "“Medyasız” seç.", "Dosyalar'a ya da Drive'a kaydet."], ["Abre el chat y toca los tres puntos.", "“Más” y luego “Exportar chat”.", "Elige “Sin archivos”.", "Guárdalo en Archivos o Drive."])),
      stack(h("label", { className: "check" }, both, L("İkimiz de bu sohbetin analiz edilmesini istiyoruz.", "Ambos queremos analizar este chat.")), err, pick, file,
        btn(L("Örnek sohbetle dene", "Probar con un ejemplo"), () => load(async () => demoChat()), "ghost")),
    ];
  }, { mode: "chat" });
}

function waNames(messages, pair) {
  const recent = messages.filter((m) => new Date(m.t).getFullYear() === YEAR).length;
  go(() => {
    const inputs = pair.map((n) => nameInput(cleanName(n)));
    const start = (year) => {
      const names = inputs.map((x, i) => cleanName(x.value) || L(`Kişi ${i + 1}`, `Persona ${i + 1}`));
      if (names[0] === names[1]) return toast(L("İki isim farklı olsun", "Usa dos nombres distintos"));
      const r = analyze(messages, pair, year);
      guess(r, names, year, r.rounds.slice(0, 6), 0, 0);
    };
    return [
      h("h1", {}, L(`${num(messages.length)} mesaj bulundu`, `${num(messages.length)} mensajes`)),
      mute(L("Karnede görünecek isimleri düzeltebilirsin.", "Puedes cambiar los nombres que se verán.")),
      stack(inputs.map((x, i) => h("label", {}, h("span", { className: i ? "dot b" : "dot" }, L(` ${i + 1}. kişi`, ` Persona ${i + 1}`)), x)),
        recent >= 50 && btn(L(`${YEAR} yılını say`, `Contar ${YEAR}`), () => start(YEAR), "main"),
        btn(L("Bütün sohbeti say", "Contar todo el chat"), () => start(null), recent >= 50 ? "ghost" : "main")),
    ];
  }, { mode: "chat" });
}

function guess(r, names, year, rounds, i, right) {
  if (i === rounds.length) return waResult(r, names, year, rounds.length, right);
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
      m.id === "slow" && mute(L("Ortanca cevap süresi. 8 saatten uzun aralar sayılmaz.", "Mediana de respuesta. No cuenta pausas de más de 8 horas."), true),
      btn(i + 1 === rounds.length ? L("Karneyi gör", "Ver boletín") : L("Sıradaki", "Siguiente"), () => guess(r, names, year, rounds, i + 1, right + ok), "main"),
    ], { mode: "chat" });
  };
  go(() => [
    h("div", { className: "top" }, h("span", {}, L("Tahmin et", "Adivina")), h("span", {}, `${i + 1} / ${rounds.length}`)), progress(i / rounds.length),
    h("h2", {}, P(m.q)), h("div", { className: "duo" }, names.map((n, w) => btn(n, () => reveal(w)))),
  ], { mode: "chat" });
}

function waResult(r, names, year, total, right) {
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
        btn(L("Modları oyna", "Jugar los modos"), home, "ghost")),
    ];
  }, { mode: "chat" });
}

// ---------------------------------------------------------------- Header and routing

function drawHeader() {
  document.documentElement.lang = lang;
  $("lang").textContent = lang === "tr" ? "ES" : "TR";
  $("lang").ariaLabel = lang === "tr" ? "Cambiar a español" : "Türkçeye geç";
  $("music").className = music.playing ? "tool on" : "tool";
  $("music").ariaLabel = L("Müzik", "Música");
  $("music").replaceChildren(svg("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }, svg("path", { d: "M9 18V6l11-2v12", fill: "none", stroke: "currentColor", "stroke-width": 2.5, "stroke-linejoin": "round", "stroke-linecap": "round" }), svg("circle", { cx: 6.5, cy: 18, r: 3, fill: "currentColor" }), svg("circle", { cx: 17.5, cy: 16, r: 3, fill: "currentColor" })));
}
$("lang").onclick = () => { lang = lang === "tr" ? "es" : "tr"; localStorage.setItem("lang", lang); drawHeader(); redraw(); };
$("music").onclick = () => {
  const choose = (id) => { id ? music.play(id) : music.stop(); sheet.close(); drawHeader(); };
  sheet.replaceChildren(h("h3", {}, L("Müzik", "Música")), stack(
    Object.entries(music.TRACKS).map(([id, t]) => btn(P(t.name), () => choose(id), music.playing === id ? "main" : "")),
    btn(music.playing ? L("Müziği kapat", "Apagar música") : L("Sessiz devam et", "Seguir sin música"), () => choose(null))));
  sheet.showModal();
};
sheet.onclick = (e) => { if (e.target === sheet) sheet.close(); };
$("home").onclick = (e) => { e.preventDefault(); if (room && !confirm(L("Odadan çıkılsın mı?", "¿Salir de la sala?"))) return; closeRoom(); home(); };

async function route() {
  if (ON_WHATSAPP) return waIntro();
  const [, kind, data] = /^#(oyna|karne|oda)=(.+)$/.exec(location.hash) || [];
  if (kind === "oda") {
    history.replaceState(null, "", "/");
    if (/^[A-Z2-9]{4}$/i.test(data)) return joinScreen(data.toUpperCase());
  }
  const saved = !kind && Room.saved();
  if (saved) { try { room = await Room.resume(drawRoom); return drawRoom(room); } catch { closeRoom(); } }
  if (!kind || kind === "oda") return home();
  const d = decodeLink(data);
  if (d && kind === "karne" && d.y) return result(d);
  if (d && kind === "oyna") { count("partner"); return partner({ v: 1, m: d.m, a: d.a, b: d.b, x: d.x }); }
  go(() => [h("h2", {}, L("Bu link bozulmuş", "Este enlace está roto")), mute(L("Kopyalanırken eksik kalmış olabilir. Tekrar göndermesini iste ya da kendin başlat.", "Quizá se copió incompleto. Pide que lo reenvíen o empieza tú.")), stack(btn(L("Yeni oyun başlat", "Nueva partida"), home, "main"))]);
}
addEventListener("hashchange", () => { if (!room) route(); });
drawHeader(); count("visit"); route();
