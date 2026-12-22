import { COUNTS, cleanCustom, cleanName, coupleType, decodeLink, encodeLink, fill, hits, questions, score, verdict } from "./core.js";
import { DARES, MODES } from "./content.js";
import { Room } from "./live.js";
import { $, BG, L, P, btn, glyph, go, h, mute, pctText, progress, refresh, save, sendLink, shareCard, stack, toast, venn, who } from "./ui.js";

// Anonymous event counter: sends only a fixed word, never names, answers or modes.
const count = (event) => navigator.sendBeacon?.(`/c/${event}`);
const store = {
  get(k, or) { try { return JSON.parse(localStorage.getItem(k)) ?? or; } catch { return or; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ } },
};
const myName = () => cleanName(store.get("me", ""));
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0];
const linkFor = (kind, data) => `${location.origin}/#${kind}=${encodeLink(data)}`;
const CUSTOM = { name: ["Kendi Sorularınız", "Sus Preguntas"], desc: ["Partnerine soracaklarını sen yaz.", "Escribe tú lo que quieres preguntar."] };
const modeOf = (id) => (id === "custom" ? CUSTOM : MODES[id]);

// ---------------------------------------------------------------- Home

const tile = (id, m, onclick, cls = "") => {
  const b = h("button", { type: "button", className: `tile ${cls}`, onclick }, glyph(id), h("div", {}, h("h3", {}, P(m.name)), h("span", {}, P(m.desc))));
  b.style.setProperty("--c", BG[id]); return b;
};
const ORDER = ["karne", "newyear", "duel", "daily", "love", "travel", "future", "night"];
const modeTiles = (pick) => ORDER.map((id) => tile(id, MODES[id], () => pick(id), id === "night" ? "dark" : ""));

function home() {
  history.replaceState(null, "", "/");
  go(() => {
    const code = h("input", { type: "text", maxLength: 5, placeholder: L("Oda kodu", "Código"), ariaLabel: L("Oda kodu", "Código de sala"), autocomplete: "off", autocapitalize: "characters", spellcheck: false });
    const past = store.get("past", []);
    return [
      h("section", { className: "hero" }, venn(L("%?", "?%"), 0.5),
        h("div", {}, h("h1", {}, L("Yüzde kaç biz?", "¿Qué tan iguales somos?")),
          mute(L("Aynı soruları ayrı ayrı cevaplayın. Ne kadar aynı düşünürseniz daireler o kadar iç içe geçer.", "Respondan lo mismo por separado. Cuanto más coincidan, más se unen los círculos.")),
          h("form", { className: "join", onsubmit: (e) => { e.preventDefault(); const c = code.value.trim().toUpperCase(); if (c.length === 5) joinScreen(c, ""); else { toast(L("Kod 5 haneli", "El código tiene 5 letras")); code.focus(); } } },
            code, h("button", {}, L("Katıl", "Entrar"))))),
      h("h2", {}, L("Bir mod seç", "Elige un modo")),
      h("div", { className: "tiles" }, modeTiles(setup), tile("custom", CUSTOM, editor),
        tile("chat", { name: ["WhatsApp gerçeği söylesin", "Que WhatsApp diga la verdad"], desc: ["Kim trip atıyor, kim geç yazıyor? Mesajlar telefonundan çıkmaz.", "¿Quién hace drama, quién tarda? Los mensajes no salen de tu móvil."] }, () => location.assign("/whatsapp"), "chat")),
      past.length > 0 && h("section", {}, h("h2", { className: "gap" }, L("Eski karneleriniz", "Resultados anteriores")),
        h("ul", { className: "list" }, past.map((r) => h("li", { className: "row" }, h("span", {}, `${cleanName(r.a)} + ${cleanName(r.b)}, ${modeOf(r.m) ? P(modeOf(r.m).name) : ""}`), h("b", {}, pctText(Number(r.pct) || 0))))),
        btn(L("Hepsini sil", "Borrar todo"), () => { store.set("past", []); refresh(); }, "ghost"), mute(L("Yalnızca bu telefonda duruyor.", "Solo se guardan en este móvil."), true)),
      h("footer", {}, mute(L("Üyelik yok. Cevaplarınızı saklamıyoruz, yalnızca kaç kez oynandığını anonim olarak sayıyoruz.", "Sin registro. No guardamos sus respuestas, solo contamos partidas de forma anónima."), true),
        h("a", { href: "/gizlilik" }, L("Gizlilik ve kullanım", "Privacidad y uso (en turco)"))),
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

const prefs = { n: 10, guess: true };
// The start message for a new game, shared by all three ways to play.
const setupGame = (m, custom) => (m === "custom" ? { mode: m, custom, guess: prefs.guess } : { mode: m, n: prefs.n, s: seed(), guess: prefs.guess });
const options = (mode) => {
  const seg = (label, on, set) => h("button", { type: "button", ariaPressed: String(on), onclick: () => { set(); const y = scrollY; refresh(); scrollTo(0, y); } }, label);
  return [
    mode !== "karne" && mode !== "custom" && h("div", { className: "tabs", role: "group", ariaLabel: L("Soru sayısı", "Número de preguntas") }, COUNTS.map((n) => seg(L(`${n} soru`, `${n} preguntas`), prefs.n === n, () => (prefs.n = n)))),
    h("label", { className: "check panel" }, h("input", { type: "checkbox", checked: prefs.guess, onchange: (e) => (prefs.guess = e.target.checked) }),
      h("span", {}, L("Tahmin turu", "Con adivinanzas"), h("small", {}, L("Her soruda partnerinin cevabını da tahmin edersin. Kim kimi daha iyi tanıyor, ortaya çıkar.", "En cada pregunta adivinas también lo que dirá tu pareja. Se verá quién conoce mejor a quién.")))),
  ];
};

function setup(mode, custom) {
  gate(mode, () => go(() => {
    const m = modeOf(mode), start = () => setupGame(mode, custom);
    return [
      venn(String(custom?.length ?? (mode === "karne" ? 10 : prefs.n)), 0.55),
      h("h1", {}, P(m.name)), mute(P(m.desc)), options(mode),
      stack(
        btn(L("İki telefonda canlı oyna", "Jugar en vivo con dos móviles"), () => nameScreen(mode, start()), "main"),
        btn(L("Tek telefonda sırayla oyna", "Jugar por turnos en un móvil"), () => namesScreen(mode, start(), false)),
        mode !== "night" && mode !== "custom" && btn(L("Cevapla, linkini gönder", "Responder y enviar enlace"), () => namesScreen(mode, start(), true)),
        btn(L("Modlara dön", "Volver a los modos"), home, "ghost")),
      (mode === "night" || mode === "custom") && mute(L("Cevaplar özel kalsın diye bu modda link ile oynama yok.", "Para proteger sus respuestas, este modo no se juega por enlace."), true),
    ];
  }, { mode }));
}

// ---------------------------------------------------------------- Writing your own questions

let draft = [{ q: "", o: ["", ""] }];
function editor() {
  go(() => {
    const field = (value, max, placeholder, set) => h("input", { type: "text", maxLength: max, placeholder, value, ariaLabel: placeholder, autocomplete: "off", oninput: (e) => set(e.target.value) });
    const redraw = () => { const y = scrollY; refresh(); scrollTo(0, y); };
    return [
      h("h1", {}, P(CUSTOM.name)), mute(L("En fazla 10 soru, her birine 2-4 seçenek. Partnerin soruları oynarken görür.", "Hasta 10 preguntas con 2 a 4 opciones. Tu pareja las verá al jugar.")),
      draft.map((d, i) => h("fieldset", { className: "panel" }, h("legend", { className: "sr" }, L(`${i + 1}. soru`, `Pregunta ${i + 1}`)),
        field(d.q, 140, L(`${i + 1}. soru: En sevdiğim yemek hangisi?`, `Pregunta ${i + 1}: ¿Cuál es mi comida favorita?`), (v) => (d.q = v)),
        d.o.map((o, j) => field(o, 60, L(`${j + 1}. seçenek`, `Opción ${j + 1}`), (v) => (d.o[j] = v))),
        h("div", { className: "tabs" }, d.o.length < 4 && btn(L("Seçenek ekle", "Añadir opción"), () => { d.o.push(""); redraw(); }), draft.length > 1 && btn(L("Soruyu sil", "Quitar"), () => { draft.splice(i, 1); redraw(); })))),
      stack(draft.length < 10 && btn(L("Soru ekle", "Añadir pregunta"), () => { draft.push({ q: "", o: ["", ""] }); redraw(); }),
        btn(L("Hazır, oynayalım", "Listo, a jugar"), () => {
          const ok = cleanCustom(draft);
          if (!ok || ok.length < draft.length) return toast(L("Her sorunun kendisini ve en az 2 seçeneğini yaz", "Completa cada pregunta con al menos 2 opciones"));
          setup("custom", ok.map((x) => ({ q: x.q[0], o: x.o.map((o) => o[0]) })));
        }, "main"), btn(L("Modlara dön", "Volver a los modos"), home, "ghost")),
    ];
  }, { mode: "custom" });
}

// ---------------------------------------------------------------- Taking turns, by link or on one phone

const nameInput = (value = "", auto = "off") => h("input", { type: "text", maxLength: 24, autocomplete: auto, value });
const errorLine = () => h("p", { className: "err", role: "alert" });

function namesScreen(mode, game, byLink) {
  go(() => {
    const a = nameInput(myName(), "given-name"), b = nameInput(), err = errorLine();
    return [h("h2", {}, L("Kimler oynuyor?", "¿Quiénes juegan?")), h("form", {
      className: "stack", noValidate: true,
      onsubmit: (e) => {
        e.preventDefault();
        const A = cleanName(a.value), B = cleanName(b.value);
        if (!A || !B) { err.textContent = L("İki ismi de yaz.", "Escribe los dos nombres."); (A ? b : a).focus(); return; }
        if (A.toLocaleLowerCase("tr") === B.toLocaleLowerCase("tr")) { err.textContent = L("İsimler farklı olsun, yoksa kim kimdir karışır.", "Usen nombres distintos para no confundirse."); b.focus(); return; }
        store.set("me", A); count("start");
        const d = { v: 2, m: mode, n: game.n, s: game.s ?? seed(), a: A, b: B, ...(game.custom ? { custom: cleanCustom(game.custom) } : {}) };
        quiz(d, 0, game.guess, (x, p) => handOff({ ...d, x, ...(game.guess ? { p } : {}) }, byLink));
      },
    }, h("label", {}, L("Senin adın", "Tu nombre"), a), h("label", {}, L("Partnerinin adı", "Nombre de tu pareja"), b), err, h("button", { className: "main" }, L("Başla", "Empezar")))];
  }, { mode });
}

const optionButton = (text, i, onclick, cls = "") => h("button", { type: "button", className: `opt ${cls}`, onclick }, h("em", {}, "ABCD"[i]), h("span", {}, text));

// One player's turn. With guessing on, every question has a second step: what will the other one say?
function quiz(d, seat, guess, done, mine = [], theirs = []) {
  const qs = questions(d), second = guess && mine.length > theirs.length, i = second ? theirs.length : mine.length;
  if (i === qs.length) return done(mine, theirs);
  const me = seat ? d.b : d.a, other = seat ? d.a : d.b;
  let locked = false;
  go(() => [
    h("div", { className: "top" }, h("span", { className: seat ? "dot b" : "dot" }, ` ${me}`), h("span", {}, `${i + 1} / ${qs.length}`)),
    progress((i + (second ? 0.5 : 0)) / qs.length),
    second && h("p", { className: "ask" }, fill(P(qs[i].q), d.a, d.b)),
    h("h2", {}, second ? L(`Sence ${other} hangisini seçer?`, `¿Qué crees que elige ${other}?`) : fill(P(qs[i].q), d.a, d.b)),
    h("div", { className: "opts" }, qs[i].o.map((o, n) => optionButton(fill(P(o), d.a, d.b), n, (e) => {
      if (locked) return; locked = true;
      e.currentTarget.classList.add((second ? !seat : seat) ? "b" : "a");
      setTimeout(() => second ? quiz(d, seat, guess, done, mine, [...theirs, n]) : quiz(d, seat, guess, done, [...mine, n], theirs), 220);
    }))),
    (i > 0 || second) && stack(btn(L("Geri", "Atrás"), () => second ? quiz(d, seat, guess, done, mine.slice(0, -1), theirs) : guess ? quiz(d, seat, guess, done, mine, theirs.slice(0, -1)) : quiz(d, seat, guess, done, mine.slice(0, -1), theirs), "ghost")),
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
    stack(btn(L("Telefon bende, başla", "Lo tengo, empezar"), () => second(d, false), "main"))], { mode: d.m });
}
function second(d, fresh) {
  quiz(d, 1, !!d.p, (y, r) => { count("finish"); const full = { ...d, y, ...(d.p ? { r } : {}) }; remember(full); result({ ...full, fresh }); });
}
function partner(d) {
  go(() => [
    venn("½", 0.15), h("h1", {}, L(`Merhaba ${d.b}`, `Hola ${d.b}`)),
    h("p", {}, L(`${d.a} yarısını doldurdu: ${P(modeOf(d.m).name)}, ${questions(d).length} soru. Aynı soruları sen de cevapla. Hile yapma, sonunda belli oluyor.`,
      `${d.a} ya respondió: ${P(modeOf(d.m).name)}, ${questions(d).length} preguntas. Responde las mismas. Sin trampas, al final se nota.`)),
    d.p && h("p", {}, L(`Senin ne diyeceğini de tahmin etti. Sen de onu tahmin edeceksin.`, `También adivinó lo que dirás. Tú adivinarás lo suyo.`)),
    stack(btn(L("Başla", "Empezar"), () => second(d, true), "main")),
  ], { mode: d.m });
}

// ---------------------------------------------------------------- Live room

let room = null, shown = "";
function closeRoom() { room?.leave(); room = null; shown = ""; }
const roomEvents = { change: drawRoom, react: (e) => fly(e) };

function nameScreen(mode, first) { liveForm(mode, L("Adın ne?", "¿Cómo te llamas?"), L("Oda kur", "Crear sala"), (name) => Room.create(name, first, roomEvents)); }
function joinScreen(code, secret) { liveForm("", L(`${code} odasına gir`, `Entrar a la sala ${code}`), L("Odaya gir", "Entrar"), (name) => Room.join(code, secret, name, roomEvents)); }
function liveForm(mode, title, action, connect) {
  go(() => {
    const name = nameInput(myName(), "given-name"), err = errorLine(), submit = h("button", { className: "main" }, action);
    return [h("h2", {}, title), h("form", {
      className: "stack", noValidate: true,
      onsubmit: async (e) => {
        e.preventDefault();
        const n = cleanName(name.value);
        if (!n) { err.textContent = L("Adını yaz.", "Escribe tu nombre."); name.focus(); return; }
        store.set("me", n); submit.disabled = true; err.textContent = "";
        try { closeRoom(); const r = await connect(n); room = r; count("live"); drawRoom(r); }
        catch (x) {
          submit.disabled = false;
          err.textContent = { 404: L("Bu kodla açık oda yok. Kodu kontrol et.", "No hay sala con ese código. Revísalo."), 409: L("Bu oda dolu. Yeni bir oda kurun.", "La sala está llena. Creen otra."), 429: L("Şu an çok yoğun. Bir dakika sonra dene.", "Hay mucha gente. Prueba en un minuto.") }[x.status]
            || L("Bağlanamadık. İnternetini kontrol edip tekrar dene.", "No pudimos conectar. Revisa tu internet.");
        }
      },
    }, h("label", {}, L("Partnerin bu ismi görecek", "Tu pareja verá este nombre"), name), err, submit, btn(L("Vazgeç", "Cancelar"), home, "ghost"))];
  }, { mode });
}

const REACTIONS = ["😂", "❤️", "😳", "🙄", "🔥"];
let lastReaction = 0;
function fly(e) {
  if (!REACTIONS.includes(e)) return;
  const el = h("div", { className: "fly", ariaHidden: "true" }, e);
  el.style.left = `${20 + Math.random() * 60}%`; document.body.append(el); setTimeout(() => el.remove(), 1800);
}

function drawRoom(r) {
  if (r !== room) return;
  const s = r.state, me = r.me, you = 1 - me, game = s.game;
  const names = s.names.map((n, i) => n || (i === me ? r.name : L("Partnerin", "Tu pareja")));
  if (r.gone) { room = null; shown = ""; return go(() => [h("h2", {}, L("Oda kapandı", "La sala se cerró")), mute(L("Uzun süre boş kaldı ya da bağlantı koptu. Yeni bir oda kurabilirsiniz.", "Estuvo inactiva o se perdió la conexión. Pueden crear otra.")), stack(btn(L("Modlara dön", "Volver a los modos"), home, "main"))]); }
  if (game?.m === "night" && !adult) { if (shown !== "gate") { shown = "gate"; gate("night", () => { shown = ""; drawRoom(r); }); } return; }

  const qs = game?.qs ?? [], mine = s.picks[me][s.q], theirs = s.picks[you][s.q], away = r.peers < 2, over = s.g > 0 && s.q >= qs.length;
  const spot = `${s.g}/${s.q}`, key = over ? `${spot}|over` : [spot, mine, theirs, away, ...names, r.key ? 1 : 0, r.approved].join("|");
  // Redraw only when something visible changed, and keep the scroll position within a question.
  if (key === shown) return;
  const both = mine !== undefined && theirs !== undefined, keep = shown.split("|")[0] === spot && s.g > 0 && !both;
  shown = key;
  const say = (m) => r.send(m);

  if (!s.g) return go(() => {
    if (me === 0 && !r.key) return [
      venn("½", 0.1), h("h2", { className: "center" }, L("Partnerin bekleniyor", "Esperando a tu pareja")), h("p", { className: "code" }, r.code),
      stack(btn(L("Daveti gönder", "Enviar invitación"), () => sendLink(L("Odaya gel. Yüzde kaç biz?", "Entra a la sala. ¿Qué tan iguales somos?"), `${location.origin}/#oda=${r.code}.${r.secret}`), "main"), btn(L("Vazgeç", "Cancelar"), () => { closeRoom(); home(); }, "ghost")),
      mute(L("Davet linkine dokunsun ya da ana sayfada bu kodu yazsın. WhatsApp'a geçip dönebilirsin, oda açık kalır.", "Que abra el enlace o escriba este código en la página principal. Puedes ir a WhatsApp y volver."), true)];
    // Joined by typing the code: compare signs, because only the link carries the shared secret.
    if (r.key && !r.linked && !r.approved) return [
      venn("½", 0.3), h("h2", { className: "center" }, me === 0 ? L(`${names[you]} odaya girdi`, `${names[you]} entró a la sala`) : L("Neredeyse hazır", "Casi listo")),
      h("p", { className: "signs", ariaLabel: L("Güvenlik işaretleri", "Símbolos de seguridad") }, r.signs.join(" ")),
      mute(L("Bu beş işaret iki telefonda da aynı mı? Aynıysa aranıza kimse girmemiş demektir.", "¿Son iguales los cinco símbolos en ambos móviles? Entonces nadie se ha metido en medio.")),
      me === 0 ? stack(btn(L("Aynı, başlayalım", "Iguales, empezar"), () => r.approve(), "main"), btn(L("Farklı, odayı kapat", "Distintos, cerrar"), () => { closeRoom(); home(); }, "ghost")) : mute(L(`${names[you]} onaylayınca oyun başlar.`, `Empieza cuando ${names[you]} confirme.`))];
    return [venn("½", 0.3), h("h2", { className: "center" }, L("Bağlanıyor", "Conectando"))];
  }, { mode: r.first?.mode ?? "" });

  if (over) {
    const d = { ...game, a: names[0], b: names[1], x: s.picks[0], y: s.picks[1], ...(game.guess ? { p: s.guesses[0], r: s.guesses[1] } : {}) };
    if (r.counted !== s.g) { r.counted = s.g; if (me === 0) count("finish"); if (!r.resumed) remember(d); }
    return result({ ...d, again: () => go(() => [
      h("h2", {}, L("Sıradaki mod?", "¿Siguiente modo?")), mute(L("İkinizin ekranında birden başlar.", "Empieza en las dos pantallas.")), options(""),
      h("div", { className: "tiles" }, modeTiles((id) => say({ t: "start", g: s.g + 1, ...setupGame(id) })))]) });
  }

  const { q, o } = qs[s.q], T = (n) => fill(P(o[n]), ...names), same = mine === theirs;
  const pick = (n, p) => { const m = { t: "pick", g: s.g, q: s.q, n, ...(game.guess ? { p } : {}) }; r.half = null; r.apply(me, m); say(m); };
  const seat = (i) => {
    const done = s.picks[i][s.q] !== undefined;
    return h("div", { className: `seat ${i ? "b" : ""} ${done ? "done" : ""}` }, h("div", {}, names[i], h("small", {}, i === you && away ? L("bağlantı koptu", "sin conexión") : done ? L("seçti", "listo") : L("düşünüyor", "pensando"))));
  };
  const knew = (i) => s.guesses[i][s.q] === s.picks[1 - i][s.q];
  const view = () => {
    const half = r.half?.spot === spot && mine === undefined ? r.half.n : null;
    return [
      h("div", { className: "top" }, h("span", {}, P(modeOf(game.m).name)), h("span", {}, `${s.q + 1} / ${qs.length}`)),
      progress(s.q / qs.length), h("div", { className: "seats" }, seat(0), seat(1)),
      away && h("p", { className: "note small" }, L("Partnerin şu an bağlı değil. Dönünce kaldığınız yerden devam edersiniz.", "Tu pareja no está conectada. Seguirán donde quedaron.")),
      half !== null && h("p", { className: "ask" }, fill(P(q), ...names)),
      h("h2", {}, half !== null ? L(`Sence ${names[you]} hangisini seçer?`, `¿Qué crees que elige ${names[you]}?`) : fill(P(q), ...names)),
      both ? h("div", { className: "reveal" },
        venn(ANIMALS[s.q % 10][0], same ? 0.92 : 0, 0.4),
        h("h3", { className: "center" }, same ? L("Aynı cevap!", "¡Coinciden!") : L("Ayrı düştünüz", "No coinciden")),
        h("p", { className: "mute center" }, same ? L(`Bu sorunun ruhu: ${ANIMALS[s.q % 10][1]}`, `Espíritu de esta pregunta: ${ANIMALS[s.q % 10][2]}`) : L("Neden bunu seçtiğinizi konuşun, sonra geçin.", "Hablen de por qué, y luego sigan.")),
        h("div", { className: "said" }, [0, 1].map((i) => h("div", {}, h("strong", { className: i ? "dot b" : "dot" }, names[i]), T(s.picks[i][s.q]),
          game.guess && h("small", { className: knew(1 - i) ? "yes" : "no" }, knew(1 - i) ? L(`${names[1 - i]} bildi`, `${names[1 - i]} acertó`) : L(`${names[1 - i]} şunu sandı: ${T(s.guesses[1 - i][s.q])}`, `${names[1 - i]} pensó: ${T(s.guesses[1 - i][s.q])}`))))),
        h("div", { className: "react", role: "group", ariaLabel: L("Tepki gönder", "Enviar reacción") }, REACTIONS.map((e) => btn(e, () => { if (Date.now() - lastReaction < 400) return; lastReaction = Date.now(); fly(e); r.send({ t: "react", e }, true); }))),
        btn(s.q + 1 === qs.length ? L("Sonucu gör", "Ver resultado") : L("Sıradaki soru", "Siguiente pregunta"), (e) => { e.currentTarget.disabled = true; say({ t: "next", g: s.g, q: s.q }); }, "main"))
      : h("div", { className: "opts" }, o.map((_, n) => {
        const b = optionButton(T(n), n, () => { if (half !== null) pick(half, n); else if (game.guess) { r.half = { spot, n }; const y = scrollY; go(view, { mode: game.m, keep: true }); scrollTo(0, Math.min(y, 120)); } else pick(n); }, mine === n ? "ab"[me] : "");
        b.disabled = mine !== undefined; return b;
      })),
      half !== null && stack(btn(L("Cevabımı değiştir", "Cambiar mi respuesta"), () => { r.half = null; go(view, { mode: game.m, keep: true }); }, "ghost")),
    ];
  };
  go(view, { mode: game.m, keep });
}

const ANIMALS = [["🦁", "Cesur Aslan", "León Valiente"], ["🐬", "Uyumlu Yunus", "Delfín Armonioso"], ["🦊", "Kurnaz Tilki", "Zorro Astuto"], ["🐼", "Huzurlu Panda", "Panda Pacífico"], ["🐺", "Sadık Kurt", "Lobo Leal"],
  ["🦉", "Bilge Baykuş", "Búho Sabio"], ["🦢", "Zarif Kuğu", "Cisne Elegante"], ["🐆", "Tutkulu Panter", "Pantera Apasionada"], ["🦅", "Özgür Kartal", "Águila Libre"], ["🦋", "Büyülü Kelebek", "Mariposa Mágica"]];

// ---------------------------------------------------------------- Result

// Past scores stay on this phone. Night and self-written games are never kept.
function remember(d) {
  if (d.m === "night" || d.m === "custom") return;
  store.set("past", [{ a: d.a, b: d.b, m: d.m, pct: score(d.x, d.y) }, ...store.get("past", [])].slice(0, 12));
}

const random = (list) => list[Math.floor(Math.random() * list.length)];
// The reading is assembled on the phone from the couple's own answers. No AI service sees them.
function fortune(d, pct) {
  const qs = questions(d), at = d.x.map((v, i) => i), Q = (i) => fill(P(qs[i].q), d.a, d.b), A = (i, n) => fill(P(qs[i].o[n]), d.a, d.b).replace(/\.$/, "");
  const same = at.filter((i) => d.x[i] === d.y[i]), diff = at.filter((i) => d.x[i] !== d.y[i]), out = [];
  out.push(pct >= 60 ? random([L("Fincanda iki yol var, ikisi de aynı kapıya çıkıyor.", "En la taza hay dos caminos y llevan a la misma puerta."), L("Fincanın dibinde tek bir şekil var: ikiniz aynı koltukta.", "En el fondo de la taza hay una sola figura: ustedes en el mismo sofá.")])
    : random([L("Fincanda iki yol var. Biri kestirme diyor, diğeri manzaralı.", "Hay dos caminos: uno dice atajo, el otro dice vistas."), L("Fincan biraz bulanık. Demek ki konuşacak çok şey var.", "La taza está turbia. Hay mucho de qué hablar.")]));
  if (same.length) { const i = random(same); out.push(/^\{[ab]\}$/.test(qs[i].o[d.x[i]][0]) ? L(`“${Q(i)}” sorusunda ikiniz de ${A(i, d.x[i])} dediniz. Bu konu kapanmıştır.`, `En “${Q(i)}” los dos dijeron ${A(i, d.x[i])}. Caso cerrado.`) : L(`“${A(i, d.x[i])}” konusunda aynı kafadasınız, bunu kaybetmeyin.`, `En “${A(i, d.x[i])}” piensan igual, no lo pierdan.`)); }
  if (diff.length) { const i = random(diff); out.push(L(`Ama “${Q(i)}” sorusu bu hafta yeniden açılacak. Çayı koyun.`, `Pero “${Q(i)}” volverá esta semana. Preparen té.`)); }
  out.push(random([L("Üç vakte kadar bir plan görünüyor. Bu sefer giden taraf olun.", "Se acerca un plan. Esta vez, háganlo."), L("Yakında bir sürpriz var. Yapan kişi bu yazıyı okuyan olabilir.", "Viene una sorpresa. Quizá la prepare quien lee esto."), L("Yıldızlar özür dilemeyi ilk beceren tarafa gülüyor.", "Las estrellas sonríen a quien pide perdón primero.")]));
  return out.join(" ");
}

// A calendar file made on the phone: the note opens on the next 14 February.
function capsule(d) {
  const text = h("textarea", { maxLength: 300, rows: 3, placeholder: L("Bir yıl içinde bizi nerede görüyorsun?", "¿Dónde nos ves dentro de un año?"), ariaLabel: L("Kapsül notu", "Nota de la cápsula") });
  return h("section", { className: "panel" }, h("h3", {}, L("Zaman kapsülü", "Cápsula del tiempo")), h("p", { className: "small" }, L("Partnerine göstermeden bir tahmin yaz. Takvimine eklenir, 14 Şubat'ta birlikte açarsınız. Bize gelmez.", "Escribe una predicción sin enseñarla. Va a tu calendario y la abren el 14 de febrero. No nos llega.")), text,
    btn(L("Takvime ekle", "Añadir al calendario"), () => {
      const note = text.value.replace(/\p{Cc}/gu, " ").trim();
      if (!note) { toast(L("Önce bir şey yaz", "Primero escribe algo")); text.focus(); return; }
      const now = new Date(), year = now.getFullYear() + (now >= new Date(now.getFullYear(), 1, 14) ? 1 : 0), esc = (s) => s.replace(/[\\;,]/g, "\\$&");
      const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Yuzde Kac Biz//TR", "BEGIN:VEVENT", `UID:${crypto.randomUUID()}`, `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, "")}`, `DTSTART:${year}0214T200000`, `DTEND:${year}0214T203000`,
        `SUMMARY:${esc(L(`Kapsül: ${d.a} ve ${d.b}`, `Cápsula: ${d.a} y ${d.b}`))}`, `DESCRIPTION:${esc(note)}`, "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Kapsül", "TRIGGER:PT0M", "END:VALARM", "END:VEVENT", "END:VCALENDAR"];
      // Calendar files wrap at 75 bytes; a continuation line starts with a space.
      const fold = (l) => { const out = []; let cur = "", size = 0; for (const c of l) { const n = new TextEncoder().encode(c).length; if (size + n > 73) { out.push(cur); cur = " "; size = 1; } cur += c; size += n; } return [...out, cur].join("\r\n"); };
      save(new Blob([lines.map(fold).join("\r\n") + "\r\n"], { type: "text/calendar" }), "kapsul-14-subat.ics");
    }));
}

function result(d) {
  const pct = score(d.x, d.y), v = verdict(pct), qs = questions(d), T = (i, n) => fill(P(qs[i].o[n]), d.a, d.b), name = P(modeOf(d.m).name);
  const kA = d.p ? hits(d.p, d.y) : 0, kB = d.r ? hits(d.r, d.x) : 0, know = Math.round(((kA + kB) / (2 * qs.length)) * 100), type = d.p && coupleType(pct, know);
  const loser = !d.p || kA === kB ? L("İkiniz birden:", "Los dos:") : `${kA < kB ? d.a : d.b}:`, dare = DARES[(d.s ?? 0) % DARES.length];
  let all = false, reading = fortune(d, pct), readIn = L(0, 1), first = true, box;
  const view = () => {
    const from = first ? 0.05 : undefined; first = false;
    if (readIn !== L(0, 1)) { readIn = L(0, 1); reading = fortune(d, pct); }
    const text = h("p", {}, reading);
    const items = qs.map((q, i) => ({ i, same: d.x[i] === d.y[i] })).filter((x) => all || !x.same);
    const diffs = d.x.filter((x, i) => x !== d.y[i]).length;
    const tab = (label, value) => h("button", { type: "button", ariaPressed: String(all === value), onclick: () => { all = value; const y = scrollY; refresh(); scrollTo(0, y); } }, label);
    const meter = (n, who, cls) => { const i = h("i"); i.style.width = `${Math.max(4, (n / qs.length) * 100)}%`; return h("div", {}, h("span", {}, h("span", {}, who), h("span", {}, `${n} / ${qs.length}`)), i); };
    const rows = d.p ? [[L(`${d.a} bildi`, `${d.a} acertó`), `${kA} / ${qs.length}`], [L(`${d.b} bildi`, `${d.b} acertó`), `${kB} / ${qs.length}`], [L("Çift tipi", "Tipo de pareja"), P(type.name)]] : [];
    return [
      venn(pctText(pct), pct / 100, from), who(d.a, d.b),
      h("div", { className: "center" }, h("h1", {}, P(v.grade)), h("p", {}, P(v.line)), mute(L(`${qs.length} soruda ${qs.length - diffs} aynı cevap`, `${qs.length - diffs} de ${qs.length} iguales`), true)),
      type && h("section", { className: "panel" }, h("h3", {}, L("Birbirinizi ne kadar tanıyorsunuz?", "¿Cuánto se conocen?")),
        h("div", { className: "bars" }, meter(kA, L(`${d.a} bildi`, `${d.a} acertó`)), meter(kB, L(`${d.b} bildi`, `${d.b} acertó`))),
        h("p", {}, h("b", {}, `${P(type.name)}. `), P(type.line))),
      stack(btn(L("Kartı paylaş", "Compartir tarjeta"), () => { count("share"); shareCard({ title: name, names: [d.a, d.b], big: pctText(pct), overlap: pct / 100, grade: P(v.grade), line: P(v.line), rows, ask: L("Siz yüzde kaçsınız?", "¿Y ustedes?"), bg: BG[d.m], dark: d.m === "night" }); }, "main"),
        d.fresh && btn(L(`Sonucu ${d.a} ile paylaş`, `Enviar resultado a ${d.a}`), () => { const { fresh, again, ...link } = d; sendLink(L(`Sonuç geldi: ${pctText(pct)}`, `Llegó el resultado: ${pctText(pct)}`), linkFor("karne", link)); })),
      h("section", { className: "panel" }, h("h3", {}, L("Kaybeden yapar", "Quien pierde, cumple")), h("p", {}, h("b", {}, `${loser} `), P(dare))),
      h("section", { className: "panel" }, h("h3", {}, L("İlişki falınız", "Su lectura de pareja")), text, btn(L("Yeni fal", "Otra lectura"), () => { reading = fortune(d, pct); text.textContent = reading; })),
      h("div", { className: "tabs" }, tab(L(`Ayrıldıklarınız (${diffs})`, `Diferentes (${diffs})`), false), tab(L(`Hepsi (${qs.length})`, `Todas (${qs.length})`), true)),
      h("ul", { className: "list" }, items.length ? items.map(({ i, same }) => h("li", {}, h("b", {}, fill(P(qs[i].q), d.a, d.b)),
        same ? h("span", { className: "same" }, T(i, d.x[i])) : [h("span", { className: "dot" }, T(i, d.x[i])), h("span", { className: "dot b" }, T(i, d.y[i]))])) : h("li", {}, L("Hiç ayrılmadınız. Bu biraz ürkütücü.", "No difieren en nada. Da un poco de miedo."))),
      box ??= capsule(d),
      stack(d.again ? btn(L("Birlikte başka mod oyna", "Jugar otro modo juntos"), d.again, "main") : btn(L("Başka mod oyna", "Jugar otro modo"), home, "main"),
        d.again && btn(L("Odadan çık", "Salir de la sala"), () => { closeRoom(); home(); }, "ghost")),
    ];
  };
  go(view, { mode: d.m });
}

// ---------------------------------------------------------------- Routing

$("home").onclick = (e) => { e.preventDefault(); if (room && !confirm(L("Odadan çıkılsın mı?", "¿Salir de la sala?"))) return; closeRoom(); home(); };

async function route() {
  const [, kind, data] = /^#(oyna|karne|oda)=(.+)$/.exec(location.hash) || [];
  if (kind === "oda") {
    // Take the secret out of the address bar and history at once.
    history.replaceState(null, "", "/");
    const [, code, secret = ""] = /^([A-Z2-9]{5})(?:\.([\w-]{24}))?$/i.exec(data) || [];
    if (code) return joinScreen(code.toUpperCase(), secret);
  }
  if (!kind && Room.saved()) { try { room = await Room.resume(roomEvents); return drawRoom(room); } catch { closeRoom(); } }
  if (!kind || kind === "oda") return home();
  const d = decodeLink(data);
  if (d && kind === "karne" && d.y) return result(d);
  if (d && kind === "oyna") { count("partner"); const { y, r, ...half } = d; return partner(half); }
  go(() => [h("h2", {}, L("Bu link bozulmuş", "Este enlace está roto")), mute(L("Kopyalanırken eksik kalmış olabilir. Tekrar göndermesini iste ya da kendin başlat.", "Quizá se copió incompleto. Pide que lo reenvíen o empieza tú.")), stack(btn(L("Yeni oyun başlat", "Nueva partida"), home, "main"))]);
}
addEventListener("hashchange", () => { if (!room) route(); });
count("visit"); route();
