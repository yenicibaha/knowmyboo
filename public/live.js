// Two-phone room. The server relays messages it cannot read.
// Key = ECDH between the phones + a secret that exists only in the invite link (after "#", so the
// server never receives it). Without that secret, a dishonest server could sit in the middle, so
// people who type the code compare five signs on both screens before the game starts.
import { newGame, reduce } from "./core.js";

const KEY = "ykb-room", EC = { name: "ECDH", namedCurve: "P-256" };
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const un64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const SIGNS = [..."🦊🐼🦁🐸🐙🦋🐢🐳🦄🐝🌵🌻🍄🌙⭐🔥🌈🍋🍓🍉🥑🍕🍩🎈🎁🎸🎲🚲🚀⚓🔑💎"];

async function post(path, body) {
  const r = await fetch(`/api/rooms${path}`, { method: "POST", body: body && JSON.stringify(body) });
  if (!r.ok) throw Object.assign(new Error("room"), { status: r.status });
  return r.json();
}

export class Room {
  constructor(name, on) {
    Object.assign(this, { name, on, state: newGame(), peers: 0, seen: 0, gone: false, linked: true, approved: false, chain: Promise.resolve() });
    this.ready = new Promise((ok) => (this.gotKey = ok));
    this.wake = () => { if (!document.hidden && !this.left) this.open(); };
  }
  // `first` is the start message the host sends once the partner is in.
  static async create(name, first, on) {
    const r = new Room(name, on); r.first = first;
    r.secret = b64(crypto.getRandomValues(new Uint8Array(18))).replace(/\+/g, "-").replace(/\//g, "_");
    await r.begin(await post("")); return r;
  }
  static async join(code, secret, name, on) { const r = new Room(name, on); r.secret = secret; await r.begin(await post(`/${encodeURIComponent(code)}/join`)); return r; }
  static saved() { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } }
  static async resume(on) {
    const s = Room.saved(), r = new Room(s.name, on);
    Object.assign(r, { code: s.code, token: s.token, me: s.me, first: s.first, secret: s.secret, pub: s.pub, resumed: true });
    r.priv = await crypto.subtle.importKey("jwk", s.jwk, EC, true, ["deriveBits"]);
    r.listen(); return r;
  }
  async begin({ code, token, me }) {
    Object.assign(this, { code, token, me });
    const pair = await crypto.subtle.generateKey(EC, true, ["deriveBits"]);
    this.priv = pair.privateKey; this.pub = b64(await crypto.subtle.exportKey("raw", pair.publicKey));
    const { secret, name, first, pub } = this;
    sessionStorage.setItem(KEY, JSON.stringify({ code, token, me, secret, name, first, pub, jwk: await crypto.subtle.exportKey("jwk", pair.privateKey) }));
    // The flag tells the host whether this phone came through the link and holds the secret.
    await this.post("k" + (secret ? 1 : 0) + pub);
    this.listen();
  }
  listen() { document.addEventListener("visibilitychange", this.wake); this.open(); }
  open() {
    this.es?.close();
    const es = (this.es = new EventSource(`/api/rooms/${this.code}/events?token=${this.token}&after=${this.seen}`));
    const queue = (f) => { this.chain = this.chain.then(f).catch(() => {}); };
    es.onmessage = (e) => queue(() => this.take(Number(e.lastEventId), JSON.parse(e.data)));
    es.addEventListener("peers", (e) => { this.peers = Number(e.data); queue(() => this.on.change(this)); });
    es.addEventListener("live", (e) => queue(async () => { const [from, data] = JSON.parse(e.data); const m = await this.decrypt(from, data); if (from !== this.me && m.t === "react") this.on.react?.(m.e); }));
    es.onerror = () => { if (es.readyState === EventSource.CLOSED && es === this.es) this.check(); };
  }
  // A closed stream can also mean a page reload or a server restart, so ask before giving up.
  async check() {
    const stop = new AbortController();
    let status = 0;
    try { status = (await fetch(`/api/rooms/${this.code}/events?token=${this.token}&after=${this.seen}`, { signal: stop.signal })).status; } catch { /* offline: try again below */ }
    stop.abort();
    if (this.left) return;
    if (status === 403 || status === 404) { this.gone = true; this.leave(); this.on.change(this); }
    else setTimeout(() => { if (!this.left) this.open(); }, 2000);
  }
  async take(id, [from, data]) {
    if (id <= this.seen) return;
    this.seen = id;
    if (data[0] !== "k") { this.apply(from, await this.decrypt(from, data)); return; }
    if (from === this.me || this.key) return;
    const other = data.slice(2), pubs = this.me === 0 ? this.pub + other : other + this.pub, enc = new TextEncoder();
    this.linked = this.me === 0 ? data[1] === "1" : !!this.secret;
    const key = await crypto.subtle.importKey("raw", un64(other), EC, false, []);
    const bits = await crypto.subtle.importKey("raw", await crypto.subtle.deriveBits({ name: "ECDH", public: key }, this.priv, 256), "HKDF", false, ["deriveKey"]);
    this.key = await crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: enc.encode(this.linked ? this.secret : ""), info: enc.encode("yuzdekacbiz-2" + pubs) }, bits, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    this.signs = [...new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(pubs)))].slice(0, 5).map((v) => SIGNS[v % 32]);
    this.gotKey();
    this.on.change(this);
    // After a reload the log is still replaying, so give it a moment before filling gaps.
    setTimeout(() => {
      if (!this.state.names[this.me]) this.send({ t: "name", n: this.name });
      if (this.linked) this.approve();
    }, this.resumed ? 1000 : 0);
  }
  approve() { if (this.me === 0 && this.state.g === 0 && !this.approved) { this.approved = true; this.send({ t: "start", g: 1, ...this.first }); } }
  apply(from, m) { const s = reduce(this.state, from, m); if (s !== this.state) { this.state = s; this.on.change(this); } }
  // The sender's seat is authenticated too, so a relay cannot pass one player's message off as the other's.
  async decrypt(from, data) {
    const raw = un64(data.slice(1));
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: raw.slice(0, 12), additionalData: Uint8Array.of(from) }, this.key, raw.slice(12))));
  }
  // Sends run one at a time so the shared log keeps this phone's order.
  send(m, live) {
    this.out = (this.out ?? Promise.resolve()).then(async () => {
      await this.ready;
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: Uint8Array.of(this.me) }, this.key, new TextEncoder().encode(JSON.stringify(m)));
      const all = new Uint8Array(12 + ct.byteLength); all.set(iv); all.set(new Uint8Array(ct), 12);
      await this.post("e" + b64(all), live);
    }).catch(() => {});
    return this.out;
  }
  async post(data, live) {
    for (let i = 0; ; i++) {
      try { return await post(`/${this.code}/send`, { token: this.token, data, live }); }
      catch (e) { if (e.status || i > 4 || live) throw e; await new Promise((r) => setTimeout(r, 600 * 2 ** i)); }
    }
  }
  leave() { this.left = true; this.es?.close(); document.removeEventListener("visibilitychange", this.wake); sessionStorage.removeItem(KEY); }
}
