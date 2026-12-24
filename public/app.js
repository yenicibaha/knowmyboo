import { COUNTS, cleanCustom, cleanName, coupleType, decodeLink, encodeLink, fill, hits, questions, score, verdict } from "./core.js";
import { DARES, MODES } from "./content.js";
import { Room } from "./live.js";
import { $, BG, afterTap, L, P, btn, glyph, go, h, lang, mute, pctText, progress, refresh, save, sendLink, shareCard, stack, toast, venn, who } from "./ui.js";

// Anonymous event counter: sends only a fixed word, never names, answers or modes.
const count = (event) => navigator.sendBeacon?.(`/c/${event}`);
const store = {
  get(k, or) { try { return JSON.parse(localStorage.getItem(k)) ?? or; } catch { return or; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ } },
};
const myName = () => cleanName(store.get("me", ""));
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0];
const linkFor = (kind, data) => `${location.origin}/#${kind}=${encodeLink(data)}`;
const CUSTOM = { name: ["Kendi Sorularınız", "Sus Preguntas", "Your Own Questions"], desc: ["Partnerine soracaklarını sen yaz.", "Escribe tú lo que quieres preguntar.", "Write what you want to ask your partner."] };
const modeOf = (id) => (id === "custom" ? CUSTOM : MODES[id]);

// ---------------------------------------------------------------- Home

const tile = (id, m, onclick, cls = "") => {
  const b = h("button", { type: "button", className: `tile ${cls}`, onclick }, glyph(id), h("div", {}, h("h3", {}, P(m.name)), h("span", {}, P(m.desc))));
  b.style.setProperty("--c", BG[id]); return b;
};
const ORDER = ["karne", "newyear", "duel", "daily", "love", "travel", "future"];
const modeTiles = (pick) => ORDER.map((id) => tile(id, MODES[id], () => pick(id)));

// Set when the WhatsApp page sends people here after erasing itself.
let wiped = false;
function home() {
  let note = wiped; wiped = false;
  history.replaceState(null, "", "/");
  go(() => {
    const code = h("input", { type: "text", maxLength: 5, placeholder: L("Oda kodu", "Código", "Room code"), ariaLabel: L("Oda kodu", "Código de sala", "Room code"), autocomplete: "off", autocapitalize: "characters", spellcheck: false });
    const past = store.get("past", []);
    return [
      note && h("section", { className: "panel erased" }, h("h2", {}, L("Sohbetin silindi ✓", "Tu chat se borró ✓", "Your chat is erased ✓")),
        h("p", {}, L("Mesajlar ve sonuç, internet açılmadan önce yalnızca o sayfadaydı. Sayfa kapandı, bize hiçbiri ulaşmadı.", "Los mensajes y el resultado solo estaban en esa página, sin internet. La página se cerró y nada nos llegó.", "The messages and the result existed only in that page, while the internet was off. The page is closed and none of it reached us.")),
        h("p", {}, h("strong", {}, L("Son adım: ", "Último paso: ", "Last step: ")), L("Dışa aktardığın sohbet dosyasını Dosyalar uygulamasından sil, “Son Silinenler”i de boşalt.", "Borra el archivo exportado desde Archivos y vacía “Eliminado”.", "Delete the exported chat file in your Files app and empty “Recently Deleted” too.")),
        btn(L("Tamam", "Vale", "OK"), () => { note = false; refresh(); }, "main")),
      h("section", { className: "hero" }, venn(L("%?", "?%", "?%"), 0.5),
        h("div", {}, h("h1", {}, L("Yüzde kaç biz?", "¿Qué tan iguales somos?", "How alike are we?")),
          mute(L("Aynı soruları ayrı ayrı cevaplayın. Ne kadar aynı düşünürseniz daireler o kadar iç içe geçer.", "Respondan lo mismo por separado. Cuanto más coincidan, más se unen los círculos.", "Answer the same questions separately. The more alike you think, the more the circles overlap.")),
          h("form", { className: "join", onsubmit: (e) => { e.preventDefault(); const c = code.value.trim().toUpperCase(); if (c.length === 5) joinScreen(c, ""); else { toast(L("Kod 5 haneli", "El código tiene 5 letras", "The code has 5 characters")); code.focus(); } } },
            code, h("button", {}, L("Katıl", "Entrar", "Join"))))),
      h("h2", {}, L("Bir mod seç", "Elige un modo", "Pick a mode")),
      h("div", { className: "tiles" }, modeTiles(setup), tile("custom", CUSTOM, editor),
        tile("chat", { name: ["WhatsApp gerçeği söylesin", "Que WhatsApp diga la verdad", "Let WhatsApp tell the truth"], desc: ["Kim trip atıyor, kim geç yazıyor? Mesajlar telefonundan çıkmaz.", "¿Quién hace drama, quién tarda? Los mensajes no salen de tu móvil.", "Who sulks, who replies late? Messages never leave your phone."] }, () => location.assign("/whatsapp"), "chat")),
      past.length > 0 && h("section", {}, h("h2", { className: "gap" }, L("Eski karneleriniz", "Resultados anteriores", "Your past results")),
        h("ul", { className: "list" }, past.map((r) => h("li", { className: "row" }, h("span", {}, `${cleanName(r.a)} + ${cleanName(r.b)}, ${modeOf(r.m) ? P(modeOf(r.m).name) : ""}`), h("b", {}, pctText(Number(r.pct) || 0))))),
        btn(L("Hepsini sil", "Borrar todo", "Delete all"), () => { store.set("past", []); refresh(); }, "ghost"), mute(L("Yalnızca bu telefonda duruyor.", "Solo se guardan en este móvil.", "Stored only on this phone."), true)),
      h("footer", {}, mute(L("Üyelik yok. Cevaplarınızı saklamıyoruz, yalnızca kaç kez oynandığını anonim olarak sayıyoruz.", "Sin registro. No guardamos sus respuestas, solo contamos partidas de forma anónima.", "No sign-up. We don't keep your answers, we only count games anonymously."), true),
        h("a", { href: L("/gizlilik", "/privacy", "/privacy") }, L("Gizlilik ve kullanım", "Privacidad y uso (en inglés)", "Privacy and use") + (["tr", "en", "es"].includes(lang) ? "" : " (English)"))),
    ];
  }, { wide: true });
}

const prefs = { n: 10, guess: true };
// The start message for a new game, shared by all three ways to play.
const setupGame = (m, custom) => (m === "custom" ? { mode: m, custom, guess: prefs.guess } : { mode: m, n: prefs.n, s: seed(), guess: prefs.guess });
const options = (mode) => {
  const seg = (label, on, set) => h("button", { type: "button", ariaPressed: String(on), onclick: () => { set(); const y = scrollY; refresh(); scrollTo(0, y); } }, label);
  return [
    mode !== "karne" && mode !== "custom" && h("div", { className: "tabs", role: "group", ariaLabel: L("Soru sayısı", "Número de preguntas", "Number of questions") }, COUNTS.map((n) => seg(L(`${n} soru`, `${n} preguntas`, `${n} questions`), prefs.n === n, () => (prefs.n = n)))),
    h("label", { className: "check panel" }, h("input", { type: "checkbox", checked: prefs.guess, onchange: (e) => (prefs.guess = e.target.checked) }),
      h("span", {}, L("Tahmin turu", "Con adivinanzas", "Guessing round"), h("small", {}, L("Her soruda partnerinin cevabını da tahmin edersin. Kim kimi daha iyi tanıyor, ortaya çıkar.", "En cada pregunta adivinas también lo que dirá tu pareja. Se verá quién conoce mejor a quién.", "On each question you also guess your partner's answer. You'll see who knows the other better.")))),
  ];
};

function setup(mode, custom) {
  go(() => {
    const m = modeOf(mode), start = () => setupGame(mode, custom);
    return [
      venn(String(custom?.length ?? (mode === "karne" ? 10 : prefs.n)), 0.55),
      h("h1", {}, P(m.name)), mute(P(m.desc)), options(mode),
      stack(
        btn(L("İki telefonda canlı oyna", "Jugar en vivo con dos móviles", "Play live on two phones"), () => nameScreen(mode, start()), "main"),
        btn(L("Tek telefonda sırayla oyna", "Jugar por turnos en un móvil", "Take turns on one phone"), () => namesScreen(mode, start(), false)),
        mode !== "custom" && btn(L("Cevapla, linkini gönder", "Responder y enviar enlace", "Answer and send a link"), () => namesScreen(mode, start(), true)),
        btn(L("Modlara dön", "Volver a los modos", "Back to modes"), home, "ghost")),
      mode === "custom" && mute(L("Cevaplar özel kalsın diye bu modda link ile oynama yok.", "Para proteger sus respuestas, este modo no se juega por enlace.", "To keep your answers private, this mode can't be played by link."), true),
    ];
  }, { mode });
}

// ---------------------------------------------------------------- Writing your own questions

let draft = [{ q: "", o: ["", ""] }];
function editor() {
  go(() => {
    const field = (value, max, placeholder, set) => h("input", { type: "text", maxLength: max, placeholder, value, ariaLabel: placeholder, autocomplete: "off", oninput: (e) => set(e.target.value) });
    const redraw = () => { const y = scrollY; refresh(); scrollTo(0, y); };
    return [
      h("h1", {}, P(CUSTOM.name)), mute(L("En fazla 10 soru, her birine 2-4 seçenek. Partnerin soruları oynarken görür.", "Hasta 10 preguntas con 2 a 4 opciones. Tu pareja las verá al jugar.", "Up to 10 questions with 2-4 options each. Your partner sees them while playing.")),
      draft.map((d, i) => h("fieldset", { className: "panel" }, h("legend", { className: "sr" }, L(`${i + 1}. soru`, `Pregunta ${i + 1}`, `Question ${i + 1}`)),
        field(d.q, 140, L(`${i + 1}. soru: En sevdiğim yemek hangisi?`, `Pregunta ${i + 1}: ¿Cuál es mi comida favorita?`, `Question ${i + 1}: What is my favourite food?`), (v) => (d.q = v)),
        d.o.map((o, j) => field(o, 60, L(`${j + 1}. seçenek`, `Opción ${j + 1}`, `Option ${j + 1}`), (v) => (d.o[j] = v))),
        h("div", { className: "tabs" }, d.o.length < 4 && btn(L("Seçenek ekle", "Añadir opción", "Add an option"), () => { d.o.push(""); redraw(); }), draft.length > 1 && btn(L("Soruyu sil", "Quitar", "Delete question"), () => { draft.splice(i, 1); redraw(); })))),
      stack(draft.length < 10 && btn(L("Soru ekle", "Añadir pregunta", "Add a question"), () => { draft.push({ q: "", o: ["", ""] }); redraw(); }),
        btn(L("Hazır, oynayalım", "Listo, a jugar", "Ready, let's play"), () => {
          const ok = cleanCustom(draft);
          if (!ok || ok.length < draft.length) return toast(L("Her sorunun kendisini ve en az 2 seçeneğini yaz", "Completa cada pregunta con al menos 2 opciones", "Write every question and at least 2 options for each"));
          setup("custom", ok.map((x) => ({ q: x.q[0], o: x.o.map((o) => o[0]) })));
        }, "main"), btn(L("Modlara dön", "Volver a los modos", "Back to modes"), home, "ghost")),
    ];
  }, { mode: "custom" });
}

// ---------------------------------------------------------------- Taking turns, by link or on one phone

const nameInput = (value = "", auto = "off") => h("input", { type: "text", maxLength: 24, autocomplete: auto, value });
const errorLine = () => h("p", { className: "err", role: "alert" });

function namesScreen(mode, game, byLink) {
  go(() => {
    const a = nameInput(myName(), "given-name"), b = nameInput(), err = errorLine();
    return [h("h2", {}, L("Kimler oynuyor?", "¿Quiénes juegan?", "Who is playing?")), h("form", {
      className: "stack", noValidate: true,
      onsubmit: (e) => {
        e.preventDefault();
        const A = cleanName(a.value), B = cleanName(b.value);
        if (!A || !B) { err.textContent = L("İki ismi de yaz.", "Escribe los dos nombres.", "Enter both names."); (A ? b : a).focus(); return; }
        if (A.toLocaleLowerCase("tr") === B.toLocaleLowerCase("tr")) { err.textContent = L("İsimler farklı olsun, yoksa kim kimdir karışır.", "Usen nombres distintos para no confundirse.", "Use two different names, or we can't tell you apart."); b.focus(); return; }
        store.set("me", A); count("start");
        const d = { v: 2, m: mode, n: game.n, s: game.s ?? seed(), a: A, b: B, ...(game.custom ? { custom: cleanCustom(game.custom) } : {}) };
        quiz(d, 0, game.guess, (x, p) => handOff({ ...d, x, ...(game.guess ? { p } : {}) }, byLink));
      },
    }, h("label", {}, L("Senin adın", "Tu nombre", "Your name"), a), h("label", {}, L("Partnerinin adı", "Nombre de tu pareja", "Your partner's name"), b), err, h("button", { className: "main" }, L("Başla", "Empezar", "Start")))];
  }, { mode });
}

const optionButton = (text, i, onclick, cls = "") => h("button", { type: "button", className: `opt ${cls}`, onclick }, h("em", {}, "ABCD"[i]), h("span", {}, text));

const SEEN_MS = 650;
const stepLabel = (step, other) => h("p", { className: "step", role: "status" }, {
  own: L("1. adım: Senin cevabın", "Paso 1: tu respuesta", "Step 1: your answer"),
  got: L("Cevabın alındı ✓", "Respuesta recibida ✓", "Got your answer ✓"),
  guess: L(`2. adım: ${other} ne dedi, tahmin et`, `Paso 2: adivina qué dijo ${other}`, `Step 2: guess what ${other} said`),
  wait: L(`Tamam ✓ ${other} bekleniyor`, `Listo ✓ Esperando a ${other}`, `Done ✓ Waiting for ${other}`),
}[step]);
const yourAnswer = (text, seat) => h("p", { className: "yours" }, h("span", { className: seat ? "dot b" : "dot" }, L(" Senin cevabın: ", " Tu respuesta: ", " Your answer: ")), h("strong", {}, text));

// One player's turn. With guessing on, every question has a second step: what will the other one say?
function quiz(d, seat, guess, done, mine = [], theirs = []) {
  const qs = questions(d), second = guess && mine.length > theirs.length, i = second ? theirs.length : mine.length;
  if (i === qs.length) return done(mine, theirs);
  const me = seat ? d.b : d.a, other = seat ? d.a : d.b;
  let locked = false;
  go(() => [
    h("div", { className: "top" }, h("span", { className: seat ? "dot b" : "dot" }, ` ${me}`), h("span", {}, `\u2066${i + 1} / ${qs.length}\u2069`)),
    progress((i + (second ? 0.5 : 0)) / qs.length),
    guess && stepLabel(second ? "guess" : "own", other),
    second && h("p", { className: "ask" }, fill(P(qs[i].q), d.a, d.b)),
    h("h2", {}, second ? L(`Sence ${other} hangisini seçer?`, `¿Qué crees que elige ${other}?`, `Which one do you think ${other} will pick?`) : fill(P(qs[i].q), d.a, d.b)),
    second && yourAnswer(fill(P(qs[i].o[mine[i]]), d.a, d.b), seat),
    h("div", { className: second ? `opts for-${seat ? "a" : "b"}` : "opts" }, qs[i].o.map((o, n) => optionButton(fill(P(o), d.a, d.b), n, (e) => {
      if (locked) return; locked = true;
      e.currentTarget.classList.add((second ? !seat : seat) ? "b" : "a");
      if (guess && !second) document.querySelector(".step").replaceWith(stepLabel("got", other));
      setTimeout(() => second ? quiz(d, seat, guess, done, mine, [...theirs, n]) : quiz(d, seat, guess, done, [...mine, n], theirs), guess && !second ? SEEN_MS : 220);
    }))),
    (i > 0 || second) && stack(btn(L("Geri", "Atrás", "Back"), () => second ? quiz(d, seat, guess, done, mine.slice(0, -1), theirs) : guess ? quiz(d, seat, guess, done, mine, theirs.slice(0, -1)) : quiz(d, seat, guess, done, mine.slice(0, -1), theirs), "ghost")),
  ], { mode: d.m });
}

function handOff(d, byLink) {
  go(() => byLink ? [
    venn("½", 0.15), h("h2", {}, L(`Sıra şu kişide: ${d.b}`, `Turno de ${d.b}`, `Next up: ${d.b}`)),
    mute(L("Senin yarın hazır. Sonuç, ikiniz de bitirince açılıyor.", "Tu mitad está lista. El resultado se abre cuando terminen los dos.", "Your half is ready. The result opens when you've both finished.")),
    stack(btn(L("Linki gönder", "Enviar enlace", "Send the link"), () => { count("send"); sendLink(L("Yarısını ben doldurdum, sıra sende. Yüzde kaç biz?", "Ya respondí mi mitad, te toca. ¿Qué tan iguales somos?", "I did my half, now it's your turn. How alike are we?"), linkFor("oyna", d)); }, "main"),
      btn(L("Yan yanayız, telefonu veriyorum", "Estamos juntos, le paso el móvil", "We're together, I'll pass the phone"), () => partner(d), "ghost")),
    mute(L("Cevapların linkin içinde taşınır. Yalnızca partnerine gönder.", "Tus respuestas viajan dentro del enlace. Envíalo solo a tu pareja.", "Your answers travel inside the link. Send it only to your partner."), true),
  ] : [venn("½", 0.15), h("h2", {}, L(`Telefonu ver: ${d.b}`, `Pásale el móvil a ${d.b}`, `Pass the phone to ${d.b}`)), mute(L("Önceki cevaplar gizli. Bakmak yok.", "Las respuestas anteriores están ocultas. Sin mirar.", "The earlier answers are hidden. No peeking.")),
    stack(btn(L("Telefon bende, başla", "Lo tengo, empezar", "I have the phone, start"), () => second(d, false), "main"))], { mode: d.m });
}
function second(d, fresh) {
  quiz(d, 1, !!d.p, (y, r) => { count("finish"); const full = { ...d, y, ...(d.p ? { r } : {}) }; remember(full); result({ ...full, fresh }); });
}
function partner(d) {
  go(() => [
    venn("½", 0.15), h("h1", {}, L(`Merhaba ${d.b}`, `Hola ${d.b}`, `Hi ${d.b}`)),
    h("p", {}, L(`${d.a} yarısını doldurdu: ${P(modeOf(d.m).name)}, ${questions(d).length} soru. Aynı soruları sen de cevapla. Hile yapma, sonunda belli oluyor.`, `${d.a} ya respondió: ${P(modeOf(d.m).name)}, ${questions(d).length} preguntas. Responde las mismas. Sin trampas, al final se nota.`, `${d.a} did their half: ${P(modeOf(d.m).name)}, ${questions(d).length} questions. Now answer the same ones. No cheating, it shows in the end.`)),
    d.p && h("p", {}, L(`Senin ne diyeceğini de tahmin etti. Sen de onu tahmin edeceksin.`, `También adivinó lo que dirás. Tú adivinarás lo suyo.`, "They also guessed what you'd say. You'll guess them too.")),
    stack(btn(L("Başla", "Empezar", "Start"), () => second(d, true), "main")),
  ], { mode: d.m });
}

// ---------------------------------------------------------------- Live room

let room = null, shown = "";
function closeRoom() { room?.leave(); room = null; shown = ""; }
const roomEvents = { change: (r) => afterTap(() => drawRoom(r)), react: (e) => fly(e) };

function nameScreen(mode, first) { liveForm(mode, L("Adın ne?", "¿Cómo te llamas?", "What's your name?"), L("Oda kur", "Crear sala", "Create a room"), (name) => Room.create(name, first, roomEvents)); }
function joinScreen(code, secret) { liveForm("", L(`${code} odasına gir`, `Entrar a la sala ${code}`, `Enter room ${code}`), L("Odaya gir", "Entrar", "Enter the room"), (name) => Room.join(code, secret, name, roomEvents)); }
function liveForm(mode, title, action, connect) {
  go(() => {
    const name = nameInput(myName(), "given-name"), err = errorLine(), submit = h("button", { className: "main" }, action);
    return [h("h2", {}, title), h("form", {
      className: "stack", noValidate: true,
      onsubmit: async (e) => {
        e.preventDefault();
        const n = cleanName(name.value);
        if (!n) { err.textContent = L("Adını yaz.", "Escribe tu nombre.", "Enter your name."); name.focus(); return; }
        store.set("me", n); submit.disabled = true; err.textContent = "";
        try { closeRoom(); const r = await connect(n); room = r; count("live"); drawRoom(r); }
        catch (x) {
          submit.disabled = false;
          err.textContent = { 404: L("Bu kodla açık oda yok. Kodu kontrol et.", "No hay sala con ese código. Revísalo.", "There's no open room with that code. Check it."), 409: L("Bu oda dolu. Yeni bir oda kurun.", "La sala está llena. Creen otra.", "This room is full. Create a new one."), 429: L("Şu an çok yoğun. Bir dakika sonra dene.", "Hay mucha gente. Prueba en un minuto.", "It's very busy right now. Try again in a minute.") }[x.status]
            || L("Bağlanamadık. İnternetini kontrol edip tekrar dene.", "No pudimos conectar. Revisa tu internet.", "We couldn't connect. Check your internet and try again.");
        }
      },
    }, h("label", {}, L("Partnerin bu ismi görecek", "Tu pareja verá este nombre", "Your partner will see this name"), name), err, submit, btn(L("Vazgeç", "Cancelar", "Cancel"), home, "ghost"))];
  }, { mode });
}

const REACTIONS = ["😂", "❤️", "😢", "😳", "🙄", "🔥", "👏"];
const MORE = ["😍", "🥰", "😘", "🤗", "😊", "😌", "🥹", "😭", "😞", "💔", "😔", "🥺", "😡", "😤", "😒", "🙃", "😏", "😈", "🤔", "🤨", "😱", "🤯", "😴", "🤢", "🤡", "🙈", "🙏", "👍", "👎", "💪", "🤝", "💋", "💖", "🎉", "🎄", "🎁", "🥂", "🌹", "🍕", "☕"];
const EMOJI = new Set([...REACTIONS, ...MORE]);
let lastReaction = 0;
function fly(e) {
  if (!EMOJI.has(e)) return;
  const el = h("div", { className: "fly", ariaHidden: "true" }, e);
  el.style.left = `${20 + Math.random() * 60}%`; document.body.append(el); setTimeout(() => el.remove(), 1800);
}
function react(r, e) {
  if (Date.now() - lastReaction < 400) return;
  lastReaction = Date.now(); fly(e); r.send({ t: "react", e }, true);
}
function pickEmoji(r) {
  const sheet = $("sheet");
  sheet.replaceChildren(h("h3", {}, L("Emoji seç", "Elige un emoji", "Pick an emoji")), h("div", { className: "emojis" }, [...EMOJI].map((e) => btn(e, () => { sheet.close(); if (room === r) react(r, e); }))));
  sheet.showModal();
}

function drawRoom(r) {
  if (r !== room) return;
  const s = r.state, me = r.me, you = 1 - me, game = s.game;
  const names = s.names.map((n, i) => n || (i === me ? r.name : L("Partnerin", "Tu pareja", "Your partner")));
  if (r.gone) { room = null; shown = ""; return go(() => [h("h2", {}, L("Oda kapandı", "La sala se cerró", "The room closed")), mute(L("Uzun süre boş kaldı ya da bağlantı koptu. Yeni bir oda kurabilirsiniz.", "Estuvo inactiva o se perdió la conexión. Pueden crear otra.", "It was idle for too long or the connection dropped. You can create a new one.")), stack(btn(L("Modlara dön", "Volver a los modos", "Back to modes"), home, "main"))]); }


  const qs = game?.qs ?? [], mine = s.picks[me][s.q], theirs = s.picks[you][s.q], away = r.peers < 2, over = s.g > 0 && s.q >= qs.length;
  const spot = `${s.g}/${s.q}`, key = over ? `${spot}|over` : [spot, mine, theirs, away, ...names, r.key ? 1 : 0, r.approved].join("|");
  // Redraw only when something visible changed, and keep the scroll position within a question.
  if (key === shown) return;
  const both = mine !== undefined && theirs !== undefined, keep = shown.split("|")[0] === spot && s.g > 0 && !both;
  shown = key;
  const say = (m) => r.send(m);

  if (!s.g) return go(() => {
    if (me === 0 && !r.key) return [
      venn("½", 0.1), h("h2", { className: "center" }, L("Partnerin bekleniyor", "Esperando a tu pareja", "Waiting for your partner")), h("p", { className: "code" }, r.code),
      stack(btn(L("Daveti gönder", "Enviar invitación", "Send the invite"), () => sendLink(L("Odaya gel. Yüzde kaç biz?", "Entra a la sala. ¿Qué tan iguales somos?", "Join my room. How alike are we?"), `${location.origin}/#oda=${r.code}.${r.secret}`), "main"), btn(L("Vazgeç", "Cancelar", "Cancel"), () => { closeRoom(); home(); }, "ghost")),
      mute(L("Davet linkine dokunsun ya da ana sayfada bu kodu yazsın. WhatsApp'a geçip dönebilirsin, oda açık kalır.", "Que abra el enlace o escriba este código en la página principal. Puedes ir a WhatsApp y volver.", "They can tap the invite link or type this code on the home page. You can switch to WhatsApp and back, the room stays open."), true)];
    // Joined by typing the code: compare signs, because only the link carries the shared secret.
    if (r.key && !r.linked && !r.approved) return [
      venn("½", 0.3), h("h2", { className: "center" }, me === 0 ? L(`${names[you]} odaya girdi`, `${names[you]} entró a la sala`, `${names[you]} joined the room`) : L("Neredeyse hazır", "Casi listo", "Almost ready")),
      h("p", { className: "signs", ariaLabel: L("Güvenlik işaretleri", "Símbolos de seguridad", "Safety signs") }, r.signs.join(" ")),
      mute(L("Bu beş işaret iki telefonda da aynı mı? Aynıysa aranıza kimse girmemiş demektir.", "¿Son iguales los cinco símbolos en ambos móviles? Entonces nadie se ha metido en medio.", "Are these five signs the same on both phones? If so, nobody has got in between you.")),
      me === 0 ? stack(btn(L("Aynı, başlayalım", "Iguales, empezar", "Same, let's start"), () => r.approve(), "main"), btn(L("Farklı, odayı kapat", "Distintos, cerrar", "Different, close the room"), () => { closeRoom(); home(); }, "ghost")) : mute(L(`${names[you]} onaylayınca oyun başlar.`, `Empieza cuando ${names[you]} confirme.`, `The game starts when ${names[you]} confirms.`))];
    return [venn("½", 0.3), h("h2", { className: "center" }, L("Bağlanıyor", "Conectando", "Connecting"))];
  }, { mode: r.first?.mode ?? "" });

  if (over) {
    const d = { ...game, a: names[0], b: names[1], x: s.picks[0], y: s.picks[1], ...(game.guess ? { p: s.guesses[0], r: s.guesses[1] } : {}) };
    if (r.counted !== s.g) { r.counted = s.g; if (me === 0) count("finish"); if (!r.resumed) remember(d); }
    return result({ ...d, again: () => go(() => [
      h("h2", {}, L("Sıradaki mod?", "¿Siguiente modo?", "What's the next mode?")), mute(L("İkinizin ekranında birden başlar.", "Empieza en las dos pantallas.", "It starts on both screens at once.")), options(""),
      h("div", { className: "tiles" }, modeTiles((id) => say({ t: "start", g: s.g + 1, ...setupGame(id) })))]) });
  }

  const { q, o } = qs[s.q], T = (n) => fill(P(o[n]), ...names), same = mine === theirs;
  const pick = (n, p) => { const m = { t: "pick", g: s.g, q: s.q, n, ...(game.guess ? { p } : {}) }; r.half = null; r.apply(me, m); say(m); };
  const seat = (i) => {
    const done = s.picks[i][s.q] !== undefined;
    return h("div", { className: `seat ${i ? "b" : ""} ${done ? "done" : ""}` }, h("div", {}, names[i], h("small", {}, i === you && away ? L("bağlantı koptu", "sin conexión", "disconnected") : done ? L("seçti", "listo", "has picked") : L("düşünüyor", "pensando", "is thinking"))));
  };
  const knew = (i) => s.guesses[i][s.q] === s.picks[1 - i][s.q];
  const view = () => {
    // With guessing on, one question takes two taps on the same options. The first tap is shown as
    // received for a moment, and the guess looks different, so nobody thinks the first tap was lost.
    const first = r.half?.spot === spot && mine === undefined ? r.half : null, half = first && !first.fresh ? first.n : null, marked = mine ?? (first?.fresh ? first.n : undefined);
    return [
      h("div", { className: "top" }, h("span", {}, P(modeOf(game.m).name)), h("span", {}, `\u2066${s.q + 1} / ${qs.length}\u2069`)),
      progress(s.q / qs.length), h("div", { className: "seats" }, seat(0), seat(1)),
      away && h("p", { className: "note small" }, L("Partnerin şu an bağlı değil. Dönünce kaldığınız yerden devam edersiniz.", "Tu pareja no está conectada. Seguirán donde quedaron.", "Your partner isn't connected right now. You'll carry on from here when they're back.")),
      game.guess && !both && stepLabel(marked === undefined ? (half === null ? "own" : "guess") : mine === undefined ? "got" : "wait", names[you]),
      half !== null && h("p", { className: "ask" }, fill(P(q), ...names)),
      h("h2", {}, half !== null ? L(`Sence ${names[you]} hangisini seçer?`, `¿Qué crees que elige ${names[you]}?`, `Which one do you think ${names[you]} will pick?`) : fill(P(q), ...names)),
      half !== null && yourAnswer(T(half), me),
      both ? h("div", { className: "reveal" },
        venn(ANIMALS[s.q % 10][0], same ? 0.92 : 0, 0.4),
        h("h3", { className: "center" }, same ? L("Aynı cevap!", "¡Coinciden!", "Same answer!") : L("Ayrı düştünüz", "No coinciden", "You disagree")),
        h("p", { className: "mute center" }, same ? L(`Bu sorunun ruhu: ${ANIMALS[s.q % 10][1]}`, `Espíritu de esta pregunta: ${ANIMALS[s.q % 10][2]}`, `The spirit of this question: ${ANIMALS[s.q % 10][3]}`) : L("Neden bunu seçtiğinizi konuşun, sonra geçin.", "Hablen de por qué, y luego sigan.", "Talk about why you picked it, then move on.")),
        h("div", { className: "said" }, [0, 1].map((i) => h("div", {}, h("strong", { className: i ? "dot b" : "dot" }, names[i]), T(s.picks[i][s.q]),
          game.guess && h("small", { className: knew(1 - i) ? "yes" : "no" }, knew(1 - i) ? L(`${names[1 - i]} bildi`, `${names[1 - i]} acertó`, `${names[1 - i]} got it right`) : L(`${names[1 - i]} şunu sandı: ${T(s.guesses[1 - i][s.q])}`, `${names[1 - i]} pensó: ${T(s.guesses[1 - i][s.q])}`, `${names[1 - i]} guessed: ${T(s.guesses[1 - i][s.q])}`))))),
        h("div", { className: "react", role: "group", ariaLabel: L("Tepki gönder", "Enviar reacción", "Send a reaction") }, REACTIONS.map((e) => btn(e, () => react(r, e))), h("button", { type: "button", className: "more", ariaLabel: L("Başka emoji seç", "Elegir otro emoji", "Pick another emoji"), onclick: () => pickEmoji(r) }, "+")),
        btn(s.q + 1 === qs.length ? L("Sonucu gör", "Ver resultado", "See the result") : L("Sıradaki soru", "Siguiente pregunta", "Next question"), (e) => { e.currentTarget.disabled = true; say({ t: "next", g: s.g, q: s.q }); }, "main"))
      : h("div", { className: half !== null ? `opts for-${"ab"[you]}` : "opts" }, o.map((_, n) => {
        const b = optionButton(T(n), n, () => {
          if (half !== null) return pick(half, n);
          if (!game.guess) return pick(n);
          const mark = r.half = { spot, n, fresh: true };
          go(view, { mode: game.m, keep: true });
          setTimeout(() => { if (room !== r || r.half !== mark) return; mark.fresh = false; afterTap(() => { const y = scrollY; refresh(); scrollTo(0, Math.min(y, 120)); }); }, SEEN_MS);
        }, marked === n ? "ab"[me] : "");
        b.disabled = marked !== undefined; return b;
      })),
      game.guess && mine !== undefined && !both && h("p", { className: "note small" }, L(`${names[you]} için tahminin: ${T(s.guesses[me][s.q])}`, `Tu apuesta para ${names[you]}: ${T(s.guesses[me][s.q])}`, `Your guess for ${names[you]}: ${T(s.guesses[me][s.q])}`)),
      half !== null && stack(btn(L("Cevabımı değiştir", "Cambiar mi respuesta", "Change my answer"), () => { r.half = null; go(view, { mode: game.m, keep: true }); }, "ghost")),
    ];
  };
  go(view, { mode: game.m, keep });
}

const ANIMALS = [["🦁", "Cesur Aslan", "León Valiente", "Brave Lion"], ["🐬", "Uyumlu Yunus", "Delfín Armonioso", "Easygoing Dolphin"], ["🦊", "Kurnaz Tilki", "Zorro Astuto", "Clever Fox"], ["🐼", "Huzurlu Panda", "Panda Pacífico", "Peaceful Panda"], ["🐺", "Sadık Kurt", "Lobo Leal", "Loyal Wolf"],
  ["🦉", "Bilge Baykuş", "Búho Sabio", "Wise Owl"], ["🦢", "Zarif Kuğu", "Cisne Elegante", "Elegant Swan"], ["🐆", "Tutkulu Panter", "Pantera Apasionada", "Passionate Panther"], ["🦅", "Özgür Kartal", "Águila Libre", "Free Eagle"], ["🦋", "Büyülü Kelebek", "Mariposa Mágica", "Magic Butterfly"]];

// ---------------------------------------------------------------- Result

// Past scores stay on this phone. Self-written games are never kept.
function remember(d) {
  if (d.m === "custom") return;
  store.set("past", [{ a: d.a, b: d.b, m: d.m, pct: score(d.x, d.y) }, ...store.get("past", [])].slice(0, 12));
}

const random = (list) => list[Math.floor(Math.random() * list.length)];
// The reading is assembled on the phone from the couple's own answers. No AI service sees them.
function fortune(d, pct) {
  const qs = questions(d), at = d.x.map((v, i) => i), Q = (i) => fill(P(qs[i].q), d.a, d.b), A = (i, n) => fill(P(qs[i].o[n]), d.a, d.b).replace(/\.$/, "");
  const same = at.filter((i) => d.x[i] === d.y[i]), diff = at.filter((i) => d.x[i] !== d.y[i]), out = [];
  out.push(pct >= 60 ? random([L("Fincanda iki yol var, ikisi de aynı kapıya çıkıyor.", "En la taza hay dos caminos y llevan a la misma puerta.", "There are two paths in the cup and both lead to the same door."), L("Fincanın dibinde tek bir şekil var: ikiniz aynı koltukta.", "En el fondo de la taza hay una sola figura: ustedes en el mismo sofá.", "There's only one shape in the cup: the two of you on the same sofa.")])
    : random([L("Fincanda iki yol var. Biri kestirme diyor, diğeri manzaralı.", "Hay dos caminos: uno dice atajo, el otro dice vistas.", "There are two paths in the cup. One says shortcut, the other says scenic route."), L("Fincan biraz bulanık. Demek ki konuşacak çok şey var.", "La taza está turbia. Hay mucho de qué hablar.", "The cup is a little cloudy. You must have a lot to talk about.")]));
  if (same.length) { const i = random(same); out.push(/^\{[ab]\}$/.test(qs[i].o[d.x[i]][0]) ? L(`“${Q(i)}” sorusunda ikiniz de ${A(i, d.x[i])} dediniz. Bu konu kapanmıştır.`, `En “${Q(i)}” los dos dijeron ${A(i, d.x[i])}. Caso cerrado.`, `On “${Q(i)}” you both said ${A(i, d.x[i])}. Case closed.`) : L(`“${A(i, d.x[i])}” konusunda aynı kafadasınız, bunu kaybetmeyin.`, `En “${A(i, d.x[i])}” piensan igual, no lo pierdan.`, `You're of one mind on “${A(i, d.x[i])}”. Don't lose that.`)); }
  if (diff.length) { const i = random(diff); out.push(L(`Ama “${Q(i)}” sorusu bu hafta yeniden açılacak. Çayı koyun.`, `Pero “${Q(i)}” volverá esta semana. Preparen té.`, `But “${Q(i)}” will come up again this week. Put the kettle on.`)); }
  out.push(random([L("Üç vakte kadar bir plan görünüyor. Bu sefer giden taraf olun.", "Se acerca un plan. Esta vez, háganlo.", "A plan is on its way. This time, be the ones who actually go."), L("Yakında bir sürpriz var. Yapan kişi bu yazıyı okuyan olabilir.", "Viene una sorpresa. Quizá la prepare quien lee esto.", "A surprise is coming soon. The one planning it may be reading this."), L("Yıldızlar özür dilemeyi ilk beceren tarafa gülüyor.", "Las estrellas sonríen a quien pide perdón primero.", "The stars smile on whoever manages to say sorry first.")]));
  return out.join(" ");
}

// A calendar file made on the phone: the note opens on the next 14 February.
function capsule(d) {
  const text = h("textarea", { maxLength: 300, rows: 3, placeholder: L("Bir yıl içinde bizi nerede görüyorsun?", "¿Dónde nos ves dentro de un año?", "Where do you see us in a year?"), ariaLabel: L("Kapsül notu", "Nota de la cápsula", "Capsule note") });
  return h("section", { className: "panel" }, h("h3", {}, L("Zaman kapsülü", "Cápsula del tiempo", "Time capsule")), h("p", { className: "small" }, L("Partnerine göstermeden bir tahmin yaz. Takvimine eklenir, 14 Şubat'ta birlikte açarsınız. Bize gelmez.", "Escribe una predicción sin enseñarla. Va a tu calendario y la abren el 14 de febrero. No nos llega.", "Write a prediction without showing your partner. It goes in your calendar and you open it together on February 14. It never reaches us.")), text,
    btn(L("Takvime ekle", "Añadir al calendario", "Add to calendar"), () => {
      const note = text.value.replace(/\p{Cc}/gu, " ").trim();
      if (!note) { toast(L("Önce bir şey yaz", "Primero escribe algo", "Write something first")); text.focus(); return; }
      const now = new Date(), year = now.getFullYear() + (now >= new Date(now.getFullYear(), 1, 14) ? 1 : 0), esc = (s) => s.replace(/[\\;,]/g, "\\$&");
      const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Yuzde Kac Biz//TR", "BEGIN:VEVENT", `UID:${crypto.randomUUID()}`, `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, "")}`, `DTSTART:${year}0214T200000`, `DTEND:${year}0214T203000`,
        `SUMMARY:${esc(L(`Kapsül: ${d.a} ve ${d.b}`, `Cápsula: ${d.a} y ${d.b}`, `Capsule: ${d.a} and ${d.b}`))}`, `DESCRIPTION:${esc(note)}`, "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Kapsül", "TRIGGER:PT0M", "END:VALARM", "END:VEVENT", "END:VCALENDAR"];
      // Calendar files wrap at 75 bytes; a continuation line starts with a space.
      const fold = (l) => { const out = []; let cur = "", size = 0; for (const c of l) { const n = new TextEncoder().encode(c).length; if (size + n > 73) { out.push(cur); cur = " "; size = 1; } cur += c; size += n; } return [...out, cur].join("\r\n"); };
      save(new Blob([lines.map(fold).join("\r\n") + "\r\n"], { type: "text/calendar" }), "kapsul-14-subat.ics");
    }));
}

function result(d) {
  const pct = score(d.x, d.y), v = verdict(pct), qs = questions(d), T = (i, n) => fill(P(qs[i].o[n]), d.a, d.b), name = P(modeOf(d.m).name);
  const kA = d.p ? hits(d.p, d.y) : 0, kB = d.r ? hits(d.r, d.x) : 0, know = Math.round(((kA + kB) / (2 * qs.length)) * 100), type = d.p && coupleType(pct, know);
  const loser = !d.p || kA === kB ? L("İkiniz birden:", "Los dos:", "Both of you:") : `${kA < kB ? d.a : d.b}:`, dare = DARES[(d.s ?? 0) % DARES.length];
  let all = false, reading = fortune(d, pct), readIn = lang, first = true, box;
  const view = () => {
    const from = first ? 0.05 : undefined; first = false;
    if (readIn !== lang) { readIn = lang; reading = fortune(d, pct); }
    const text = h("p", {}, reading);
    const items = qs.map((q, i) => ({ i, same: d.x[i] === d.y[i] })).filter((x) => all || !x.same);
    const diffs = d.x.filter((x, i) => x !== d.y[i]).length;
    const tab = (label, value) => h("button", { type: "button", ariaPressed: String(all === value), onclick: () => { all = value; const y = scrollY; refresh(); scrollTo(0, y); } }, label);
    const meter = (n, who, cls) => { const i = h("i"); i.style.width = `${Math.max(4, (n / qs.length) * 100)}%`; return h("div", {}, h("span", {}, h("span", {}, who), h("span", {}, `\u2066${n} / ${qs.length}\u2069`)), i); };
    const rows = d.p ? [[L(`${d.a} bildi`, `${d.a} acertó`, `${d.a} got right`), `\u2066${kA} / ${qs.length}\u2069`], [L(`${d.b} bildi`, `${d.b} acertó`, `${d.b} got right`), `\u2066${kB} / ${qs.length}\u2069`], [L("Çift tipi", "Tipo de pareja", "Couple type"), P(type.name)]] : [];
    return [
      venn(pctText(pct), pct / 100, from), who(d.a, d.b),
      h("div", { className: "center" }, h("h1", {}, P(v.grade)), h("p", {}, P(v.line)), mute(L(`${qs.length} soruda ${qs.length - diffs} aynı cevap`, `${qs.length - diffs} de ${qs.length} iguales`, `${qs.length - diffs} matching answers out of ${qs.length}`), true)),
      type && h("section", { className: "panel" }, h("h3", {}, L("Birbirinizi ne kadar tanıyorsunuz?", "¿Cuánto se conocen?", "How well do you know each other?")),
        h("div", { className: "bars" }, meter(kA, L(`${d.a} bildi`, `${d.a} acertó`, `${d.a} got right`)), meter(kB, L(`${d.b} bildi`, `${d.b} acertó`, `${d.b} got right`))),
        h("p", {}, h("b", {}, `${P(type.name)}. `), P(type.line))),
      stack(btn(L("Kartı paylaş", "Compartir tarjeta", "Share the card"), () => { count("share"); shareCard({ title: name, names: [d.a, d.b], big: pctText(pct), overlap: pct / 100, grade: P(v.grade), line: P(v.line), rows, ask: L("Siz yüzde kaçsınız?", "¿Y ustedes?", "How alike are you two?"), bg: BG[d.m] }); }, "main"),
        d.fresh && btn(L(`Sonucu ${d.a} ile paylaş`, `Enviar resultado a ${d.a}`, `Share the result with ${d.a}`), () => { const { fresh, again, ...link } = d; sendLink(L(`Sonuç geldi: ${pctText(pct)}`, `Llegó el resultado: ${pctText(pct)}`, `The result is in: ${pctText(pct)}`), linkFor("karne", link)); })),
      h("section", { className: "panel" }, h("h3", {}, L("Kaybeden yapar", "Quien pierde, cumple", "Loser's dare")), h("p", {}, h("b", {}, `${loser} `), P(dare))),
      h("section", { className: "panel" }, h("h3", {}, L("İlişki falınız", "Su lectura de pareja", "Your fortune")), text, btn(L("Yeni fal", "Otra lectura", "New fortune"), () => { reading = fortune(d, pct); text.textContent = reading; })),
      h("div", { className: "tabs" }, tab(L(`Ayrıldıklarınız (${diffs})`, `Diferentes (${diffs})`, `Where you differ (${diffs})`), false), tab(L(`Hepsi (${qs.length})`, `Todas (${qs.length})`, `All (${qs.length})`), true)),
      h("ul", { className: "list" }, items.length ? items.map(({ i, same }) => h("li", {}, h("b", {}, fill(P(qs[i].q), d.a, d.b)),
        same ? h("span", { className: "same" }, T(i, d.x[i])) : [h("span", { className: "dot" }, T(i, d.x[i])), h("span", { className: "dot b" }, T(i, d.y[i]))])) : h("li", {}, L("Hiç ayrılmadınız. Bu biraz ürkütücü.", "No difieren en nada. Da un poco de miedo.", "You never disagreed. That's slightly scary."))),
      box ??= capsule(d),
      stack(d.again ? btn(L("Birlikte başka mod oyna", "Jugar otro modo juntos", "Play another mode together"), d.again, "main") : btn(L("Başka mod oyna", "Jugar otro modo", "Play another mode"), home, "main"),
        d.again && btn(L("Odadan çık", "Salir de la sala", "Leave the room"), () => { closeRoom(); home(); }, "ghost")),
    ];
  };
  go(view, { mode: d.m });
}

// ---------------------------------------------------------------- Routing

$("home").onclick = (e) => { e.preventDefault(); if (room && !confirm(L("Odadan çıkılsın mı?", "¿Salir de la sala?", "Leave the room?"))) return; closeRoom(); home(); };

async function route() {
  const [, kind, data] = /^#(oyna|karne|oda)=(.+)$/.exec(location.hash) || [];
  if (location.hash === "#silindi") { wiped = true; return home(); }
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
  go(() => [h("h2", {}, L("Bu link bozulmuş", "Este enlace está roto", "This link is broken")), mute(L("Kopyalanırken eksik kalmış olabilir. Tekrar göndermesini iste ya da kendin başlat.", "Quizá se copió incompleto. Pide que lo reenvíen o empieza tú.", "Part of it may have been lost when it was copied. Ask for it again or start your own.")), stack(btn(L("Yeni oyun başlat", "Nueva partida", "Start a new game"), home, "main"))]);
}
addEventListener("hashchange", () => { if (!room) route(); });
count("visit"); route();
