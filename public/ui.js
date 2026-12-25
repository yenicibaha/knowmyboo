// Shared interface helpers for both pages. No network calls in this file.
import { THEMES, drawCard } from "./card.js";
import { swapped } from "./colors.js";
import * as music from "./music.js";

export const $ = (id) => document.getElementById(id);
const app = $("app"), toastEl = $("toast"), sheet = $("sheet");
export const BG = { karne: "#ffd84d", awards: "#eadfae", duel: "#bdeeea", newyear: "#ffe0b8", daily: "#bfebcf", love: "#ffc3d3", travel: "#b5e1ff", future: "#dccfff", custom: "#e9e4f5", chat: "#d9f26e" };

export const LANGS = { tr: "Türkçe", en: "English", es: "Español", zh: "中文", hi: "हिन्दी", ar: "العربية", fr: "Français", bn: "বাংলা", pt: "Português", ru: "Русский", ur: "اردو", id: "Bahasa Indonesia" };
const BUILT_IN = ["tr", "en", "es"], RTL = ["ar", "ur"];
// Many people in Turkey keep their phone in English, so the time zone counts too.
function firstLanguage() {
  const own = navigator.language.slice(0, 2);
  if (own !== "en" && Object.hasOwn(LANGS, own)) return own;
  return Intl.DateTimeFormat().resolvedOptions().timeZone === "Europe/Istanbul" ? "tr" : "en";
}
let first = firstLanguage(), choice = 0;
try { const saved = localStorage.getItem("lang"); if (Object.hasOwn(LANGS, saved)) first = saved; } catch { /* storage blocked */ }
export let lang = BUILT_IN.includes(first) ? first : "en"; // English until the chosen file has arrived
// Couples write their own questions in one language, so a missing translation falls back to the first text.
export const L = (tr, es, en) => {
  if (lang === "tr" || en === undefined) return lang === "es" && es !== undefined ? es : tr;
  return lang === "es" ? es : lang === "en" ? en : translate(en);
};

// The other languages live in i18n/<code>.js, keyed by the English text, and load only when chosen.
let words = {}, patterns = [];
function translate(en) {
  if (Array.isArray(en)) return en.map(translate);
  if (typeof en !== "string") return en;
  if (Object.hasOwn(words, en)) return words[en];
  for (const [re, order, to] of patterns) {
    const m = re.exec(en);
    if (m) return to.replace(/\{(\d)\}/g, (_, n) => m[order.indexOf(n) + 1]);
  }
  return en;
}
async function load(id) {
  if (!BUILT_IN.includes(id)) {
    const next = (await import(`./i18n/${id}.js`)).default;
    words = next;
    // Longest fixed text first, so a short pattern never catches a longer sentence.
    patterns = Object.entries(next).filter(([k]) => /\{\d\}/.test(k)).sort(([a], [b]) => b.length - a.length).map(([k, to]) => [
      new RegExp(`^${k.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{\d\}/g, "([^]*?)")}$`), [...k.matchAll(/\{(\d)\}/g)].map((m) => m[1]), to]);
  }
  lang = id;
}
export const P = (pair) => L(...pair);
export const num = (n) => n.toLocaleString(L("tr-TR", "es-ES", "en-GB"));
export const pctText = (n) => L(`%${n}`, `${n}%`, `${n}%`);

// ---------------------------------------------------------------- DOM helpers

// Text always goes through text nodes, so names from links or chats can never become markup.
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (k in el) el[k] = v; else el.setAttribute(k, v);
  el.append(...kids.flat(2).filter((x) => x !== null && x !== undefined && x !== false));
  return el;
}
export function svg(tag, attrs, ...kids) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...kids); return el;
}
export const btn = (text, onclick, className = "") => h("button", { type: "button", onclick, className }, text);
export const stack = (...kids) => h("div", { className: "stack" }, ...kids);
export const mute = (text, small) => h("p", { className: small ? "mute small" : "mute" }, text);

let redraw = () => {};
export const refresh = () => redraw();
export function go(render, { mode = "", wide = false, keep = false } = {}) {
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
// A redraw between finger down and finger up would swallow the tap, so redraws from outside wait for it.
let pressed = false, waiting = null, pressTimer;
const release = () => { clearTimeout(pressTimer); pressed = false; const f = waiting; waiting = null; f?.(); };
app.addEventListener("pointerdown", () => { clearTimeout(pressTimer); pressed = true; pressTimer = setTimeout(release, 3000); });
app.addEventListener("click", release); // runs after the button's own handler
addEventListener("pointerup", () => { if (pressed) { clearTimeout(pressTimer); pressTimer = setTimeout(release, 80); } });
addEventListener("pointercancel", release);
export const afterTap = (f) => { if (pressed) waiting = f; else f(); };

let toastTimer;
export function toast(t) { toastEl.textContent = t; clearTimeout(toastTimer); toastTimer = setTimeout(() => (toastEl.textContent = ""), 3500); }

export function venn(text, overlap, from) {
  const el = h("div", { className: "venn" }, h("i"), h("i"), h("b", { className: text.length > 4 ? "long" : "" }, text));
  el.style.setProperty("--d", 1 - (from ?? overlap));
  if (from !== undefined) setTimeout(() => el.style.setProperty("--d", 1 - overlap), 60);
  return el;
}
// Gives the two people their colours for everything drawn after this. No names: back to the default.
export const tint = (a, b) => document.documentElement.classList.toggle("swap", swapped(a, b));
export const who = (a, b) => h("p", { className: "who" }, h("span", {}, a), h("span", {}, b));
export function progress(f) { const i = h("i"); i.style.width = `${Math.max(3, f * 100)}%`; return h("div", { className: "bar", ariaHidden: "true" }, i); }

// Every mode is a different relation between the same two circles.
const GLYPHS = {
  karne: [[18, 20, 13], [46, 44, 13]], daily: [[22, 32, 17], [42, 32, 17]], love: [[26, 32, 21], [38, 32, 21]],
  travel: [[13, 50, 9], [42, 24, 18]], future: [[17, 47, 11], [40, 27, 22]], chat: [[20, 26, 15], [43, 38, 18]],
  awards: [[22, 43, 16], [42, 43, 16]], duel: [[17, 32, 14], [47, 32, 14]], newyear: [[32, 20, 12], [32, 42, 17]], custom: [[22, 40, 14], [40, 40, 14]],
};
export function glyph(id) {
  const [[x, y, r], [X, Y, R]] = GLYPHS[id], extra = { karne: "M46 11 18 53", travel: "M17 40C20 30 24 26 28 25", custom: "M31 26 V8 M22 17 H40", awards: "M21 21 18 7 27 13 32 4 37 13 46 7 43 21Z", newyear: "M32 6 V3 M46 12 L49 9 M18 12 L15 9" }[id];
  return svg("svg", { viewBox: "0 0 64 64", class: "glyph", "aria-hidden": "true" },
    ...(id === "chat" ? [svg("path", { d: "M7 32 5 47 20 40Z", fill: "#ff4b3a" }), svg("path", { d: "M58 46 61 61 44 55Z", fill: "#3d5afe" })] : []),
    svg("circle", { cx: x, cy: y, r, fill: "#ff4b3a" }), svg("circle", { cx: X, cy: Y, r: R, fill: "#3d5afe", class: "blend" }),
    ...(extra ? [svg("path", { d: extra, fill: "none", stroke: "#1a1030", "stroke-width": id === "karne" ? 6 : 3.5, "stroke-linecap": "round", "stroke-dasharray": id === "travel" ? "1 7" : "none" })] : []));
}

// ---------------------------------------------------------------- Sharing

export async function sendLink(text, url) {
  if (navigator.share) {
    try { return await navigator.share({ text, url }); } catch (e) { if (e.name === "AbortError") return; }
  }
  try { await navigator.clipboard.writeText(`${text} ${url}`); toast(L("Link kopyalandı", "Enlace copiado", "Link copied")); }
  catch { prompt(L("Linki kopyala:", "Copia el enlace:", "Copy the link:"), url); }
}
export const recap = (year) => (year ? L(`${year} İlişki Özetimiz`, `Nuestro resumen ${year}`, `Our ${year} Relationship Recap`) : L("İlişki Özetimiz", "Nuestro resumen", "Our Relationship Recap"));
const paint = (card) => drawCard({ ...card, swap: swapped(...card.names), tiktok: "TikTok: @knowmyboo", host: location.host.replace(/^(?=[^.]+\.com$)/, "www.") });
const themeNames = () => ({ mode: L("Mod rengi", "Color del modo", "Mode colour"), night: L("Gece", "Noche", "Night"), snow: L("Yılbaşı", "Año nuevo", "New Year"), sunset: L("Gün batımı", "Atardecer", "Sunset"), pink: L("Pembe", "Rosa", "Pink"), cream: L("Krem", "Crema", "Cream") });
let theme = "mode";
// The card with a live preview. The person picks the theme and which rows go on it; rows are [question, answer] pairs.
export function cardSheet(card, options, picked, shared) {
  const MAX = 4, on = new Set(picked), view = h("div", { className: "cardview" }); let file;
  const boxes = options.map(([k, v], i) => h("label", { className: "check" }, h("input", { type: "checkbox", checked: on.has(i), onchange: (e) => { e.target.checked ? on.add(i) : on.delete(i); draw(); } }), h("span", {}, k, h("small", {}, v))));
  const draw = () => {
    // A real picture, so it can also be saved by holding it. The file is ready before the tap: browsers may refuse to share or save after a wait.
    const url = paint({ ...card, theme, rows: options.filter((_, i) => on.has(i)) }).toDataURL("image/png");
    file = new File([Uint8Array.from(atob(url.split(",")[1]), (c) => c.charCodeAt(0))], "know-my-boo.png", { type: "image/png" });
    view.replaceChildren(h("img", { src: url, alt: `${card.title}: ${card.big}` }));
    boxes.forEach((b, i) => (b.firstChild.disabled = on.size >= MAX && !on.has(i)));
    themes.forEach(([id, b]) => (b.ariaPressed = String(id === theme)));
  };
  const themes = Object.entries(themeNames()).map(([id, name]) => {
    const { bg = [card.bg] } = THEMES[id], dot = h("i", { ariaHidden: "true" }); dot.style.background = `linear-gradient(${bg[0]},${bg.at(-1)})`;
    return [id, h("button", { type: "button", onclick: () => { theme = id; draw(); } }, dot, name)];
  });
  draw();
  sheet.replaceChildren(h("h3", {}, L("Kartınız hazır", "Su tarjeta está lista", "Your card is ready")), view,
    h("div", { className: "themes", role: "group", ariaLabel: L("Kart teması", "Tema de la tarjeta", "Card theme") }, themes.map(([, b]) => b)),
    stack(btn(L("Resmi indir", "Descargar imagen", "Download the picture"), () => { shared(); download(file); }, "main"),
      navigator.canShare?.({ files: [file] }) && btn(L("Paylaş", "Compartir", "Share"), () => { shared(); shareFile(file); })),
    h("p", { className: "small hint" }, L("Resme basılı tutarak da kaydedebilirsin.", "También puedes mantener pulsada la imagen para guardarla.", "You can also hold the picture to save it.")),
    options.length > 0 && h("fieldset", { className: "pick" }, h("legend", {}, L("Karta hangi cevaplar girsin?", "¿Qué respuestas van en la tarjeta?", "Which answers go on the card?")), h("p", { className: "small" }, L("En fazla 4 tane seç.", "Elige hasta 4.", "Pick up to 4.")), boxes),
    stack(btn(L("Kapat", "Cerrar", "Close"), () => sheet.close(), "ghost")));
  sheet.showModal(); sheet.scrollTop = 0;
}
async function shareFile(file) {
  try { await navigator.share({ files: [file] }); sheet.close(); } catch (e) { if (e.name !== "AbortError") download(file); }
}
function download(file) { save(file, file.name); sheet.close(); toast(L("Resim İndirilenler'e gidiyor", "La imagen va a Descargas", "The picture is going to Downloads")); }
export function save(blob, name) {
  const url = URL.createObjectURL(blob);
  h("a", { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 600e3); // some browsers ask first and only then read the file
}

// ---------------------------------------------------------------- Header

function drawHeader() {
  document.documentElement.lang = lang;
  const brand = "Know My BOO!";
  document.querySelector("#home span").textContent = brand;
  document.title = location.pathname === "/whatsapp" ? `${L("WhatsApp Karnesi", "Boletín de WhatsApp", "WhatsApp Report Card")} | ${brand}` : `${brand} ${L("Çift oyunu", "Juego de pareja", "Couples quiz")}`;
  document.documentElement.dir = RTL.includes(lang) ? "rtl" : "ltr";
  $("lang").textContent = lang.toUpperCase();
  $("lang").ariaLabel = `${L("Dil", "Idioma", "Language")}: ${LANGS[lang]}`;
  $("music").className = music.playing ? "tool on" : "tool";
  $("music").ariaLabel = L("Müzik", "Música", "Music");
  $("music").replaceChildren(svg("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }, svg("path", { d: "M9 18V6l11-2v12", fill: "none", stroke: "currentColor", "stroke-width": 2.5, "stroke-linejoin": "round", "stroke-linecap": "round" }), svg("circle", { cx: 6.5, cy: 18, r: 3, fill: "currentColor" }), svg("circle", { cx: 17.5, cy: 16, r: 3, fill: "currentColor" })));
}
$("lang").onclick = () => {
  const choose = async (id) => {
    const mine = ++choice;
    sheet.close();
    try { await load(id); } catch { if (mine === choice) toast(L("Bu dil indirilemedi. İnterneti açıp tekrar dene.", "No se pudo descargar el idioma. Activa internet e inténtalo de nuevo.", "This language couldn't be downloaded. Turn on the internet and try again.")); return; }
    if (mine !== choice) return;
    try { localStorage.setItem("lang", id); } catch { /* storage blocked */ }
    drawHeader(); redraw();
  };
  sheet.replaceChildren(h("h3", {}, L("Dil", "Idioma", "Language")), h("div", { className: "stack langs" }, Object.entries(LANGS).map(([id, name]) => { const b = btn(name, () => choose(id), lang === id ? "main" : ""); b.lang = id; return b; })));
  sheet.showModal();
};
$("music").onclick = () => {
  const choose = (id) => { id ? music.play(id) : music.stop(); sheet.close(); drawHeader(); };
  sheet.replaceChildren(h("h3", {}, L("Müzik", "Música", "Music")), stack(
    Object.entries(music.TRACKS).map(([id, t]) => btn(P(t.name), () => choose(id), music.playing === id ? "main" : "")),
    btn(music.playing ? L("Müziği kapat", "Apagar música", "Turn off music") : L("Sessiz devam et", "Seguir sin música", "Continue in silence"), () => choose(null))));
  sheet.showModal();
};
sheet.onclose = () => { if (!sheet.open) sheet.replaceChildren(); };
sheet.onclick = (e) => { if (e.target === sheet) sheet.close(); };
// Not a top-level await: some Safari versions run importing modules too early with it.
if (first !== lang) {
  const mine = ++choice, show = () => { app.hidden = false; };
  app.hidden = true; setTimeout(show, 2500);
  load(first).then(() => { if (mine === choice) { drawHeader(); redraw(); } }, () => {}).finally(show);
}
drawHeader();
