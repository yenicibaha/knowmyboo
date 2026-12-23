// Pure game logic: links, live game state and scoring.
// Nothing in this file touches the network or the DOM.
import { MODES } from "./content.js";

export const YEAR = 2026;
const NAME_MAX = 24;

export const fill = (s, a, b) => s.replace(/\{([ab])\}/g, (_, k) => (k === "a" ? a : b));

export const cleanName = (s) =>
  String(s ?? "").replace(/[\p{Cc}\p{Cf}]/gu, "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX);

export function encodeLink(data) {
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// Both phones draw the same questions from the same seed. The year report keeps its own order.
export function draw(mode, n, seed) {
  const all = MODES[mode].questions.map((_, i) => i);
  if (mode === "karne") return all;
  let s = seed >>> 0;
  const rnd = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  return all.slice(0, n);
}
export const COUNTS = [10, 20];
const validDraw = (mode, n, seed) => COUNTS.includes(n) && Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32 && Object.hasOwn(MODES, mode);

// Questions written by the players: plain text only, length and count limited.
export function cleanCustom(list) {
  const text = (v, max) => String(typeof v === "string" ? v : "").replace(/[\p{Cc}\p{Cf}]/gu, "").replace(/\s+/g, " ").trim().slice(0, max);
  if (!Array.isArray(list)) return null;
  const out = list.slice(0, 10).map((x) => ({ q: text(x?.q, 140), o: (Array.isArray(x?.o) ? x.o : []).slice(0, 4).map((v) => text(v, 60)).filter(Boolean) })).filter((x) => x.q && x.o.length > 1);
  return out.length ? out.map((x) => ({ q: [x.q, x.q], o: x.o.map((v) => [v, v]) })) : null;
}

export const questions = (d) => d.custom ?? (d.v === 1 ? MODES[d.m].questions : draw(d.m, d.n, d.s).map((i) => MODES[d.m].questions[i]));

const validAnswers = (x, qs) =>
  Array.isArray(x) && x.length === qs.length &&
  x.every((v, i) => Number.isInteger(v) && v >= 0 && v < qs[i].o.length);

// Links are untrusted input: anything malformed returns null. A link without "m" is an older 2026 one.
// x, y: the two players' answers. p, r: what each guessed the other would answer.
export function decodeLink(text) {
  try {
    if (!text || text.length > 2000) return null;
    const bin = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
    const d = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
    const a = cleanName(d.a), b = cleanName(d.b), m = d.m ?? "karne";
    if (!a || !b || !Object.hasOwn(MODES, m)) return null;
    if (d.v === 2 ? !validDraw(m, d.n, d.s) : d.v !== 1) return null;
    const out = { v: d.v, m, a, b, ...(d.v === 2 ? { n: d.n, s: d.s } : {}) }, qs = questions(out);
    for (const k of ["x", "y", "p", "r"]) if (d[k] !== undefined) { if (!validAnswers(d[k], qs)) return null; out[k] = d[k]; }
    if (!out.x || (out.p && out.y && !out.r)) return null;
    return out;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- Live rooms

export const newGame = () => ({ names: ["", ""], g: 0, game: null, q: 0, picks: [[], []], guesses: [[], []] });

// Both phones replay the same ordered log through this function, so they always agree.
// Repeated or stale messages change nothing, which makes reconnecting safe.
export function reduce(s, from, m) {
  if (m.t === "name") {
    const names = [...s.names]; names[from] = cleanName(m.n);
    return { ...s, names };
  }
  if (m.t === "start" && Number.isInteger(m.g) && m.g === s.g + 1) {
    const custom = m.mode === "custom" ? cleanCustom(m.custom) : null;
    if (!custom && !validDraw(m.mode, m.n, m.s)) return s;
    const game = { v: 2, m: m.mode, n: m.n, s: Number.isInteger(m.s) ? m.s >>> 0 : 0, guess: m.guess === true, ...(custom ? { custom } : {}) };
    return { ...s, g: m.g, game: { ...game, qs: questions(game) }, q: 0, picks: [[], []], guesses: [[], []] };
  }
  if (m.g !== s.g || m.q !== s.q || !s.game) return s;
  const o = s.game.qs[s.q]?.o, ok = (v) => Number.isInteger(v) && v >= 0 && v < o?.length;
  if (m.t === "pick" && s.picks[from][s.q] === undefined && ok(m.n) && (!s.game.guess || ok(m.p))) {
    const picks = s.picks.map((p) => [...p]), guesses = s.guesses.map((p) => [...p]);
    picks[from][s.q] = m.n; if (s.game.guess) guesses[from][s.q] = m.p;
    return { ...s, picks, guesses };
  }
  if (m.t === "next" && s.picks[0][s.q] !== undefined && s.picks[1][s.q] !== undefined) return { ...s, q: s.q + 1 };
  return s;
}

export const hits = (guess, real) => guess.filter((v, i) => v === real[i]).length;
export const score = (x, y) => Math.round((hits(x, y) / x.length) * 100);

export function verdict(pct) {
  if (pct === 100) return { grade: ["Pekiyi", "Sobresaliente", "Outstanding"], line: ["Aynı kişisiniz. Biriniz fazla.", "Son la misma persona. Sobra uno.", "You're the same person. One of you is spare."] };
  if (pct >= 80) return { grade: ["Pekiyi", "Sobresaliente", "Outstanding"], line: ["Ruh ikizi, ama sinir bozucu türden.", "Almas gemelas, de las insoportables.", "Soulmates, the annoying kind."] };
  if (pct >= 60) return { grade: ["İyi", "Notable", "Good"], line: ["Aynı dizi, farklı bölüm.", "La misma serie, distinto capítulo.", "Same series, different episode."] };
  if (pct >= 40) return { grade: ["Orta", "Bien", "Average"], line: ["Aynı masada iki ayrı sohbet.", "Dos conversaciones en la misma mesa.", "Two separate conversations at the same table."] };
  if (pct >= 20) return { grade: ["Geçer", "Suficiente", "Pass"], line: ["Siz tanıştınız mı?", "¿Ustedes se conocen?", "Have you two met?"] };
  return { grade: ["Zayıf", "Insuficiente", "Poor"], line: ["Zıt kutuplar dedik, bu kadarını beklemedik.", "Polos opuestos, pero no tanto.", "They say opposites attract, but this is a lot."] };
}

// With guessing on, the result says two things: do they agree, and do they know each other.
export function coupleType(match, know) {
  if (match >= 50) return know >= 50
    ? { name: ["Tek Beyin", "Un Solo Cerebro", "One Brain"], line: ["Aynı düşünüyorsunuz, üstelik bunu biliyorsunuz.", "Piensan igual y además lo saben.", "You think alike, and you know it."] }
    : { name: ["Habersiz İkizler", "Gemelos Despistados", "Oblivious Twins"], line: ["Aynı düşünüyorsunuz ama bundan haberiniz yok.", "Piensan igual, pero no se han enterado.", "You think alike but have no idea."] };
  return know >= 50
    ? { name: ["Zıt ama Ezbere", "Opuestos de Memoria", "Opposites by Heart"], line: ["Ayrı düşünüyorsunuz ama birbirinizi ezbere biliyorsunuz.", "Piensan distinto, pero se conocen de memoria.", "You think differently but know each other by heart."] }
    : { name: ["Yeni Sezon", "Nueva Temporada", "New Season"], line: ["Daha keşfedilecek çok bölümünüz var.", "Les quedan muchos capítulos por descubrir.", "You still have plenty of episodes to discover."] };
}
