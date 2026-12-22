// Two-phone room. The server relays messages it cannot read: the phones agree on a key (ECDH)
// and every answer is encrypted with it (AES-GCM).
import { newGame, reduce } from "./core.js";

const KEY = "ykb-room", EC = { name: "ECDH", namedCurve: "P-256" };
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const un64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function post(path, body) {
  const r = await fetch(`/api/rooms${path}`, { method: "POST", body: body && JSON.stringify(body) });
  if (!r.ok) throw Object.assign(new Error("room"), { status: r.status });
  return r.json();
}

export class Room {
  constructor(name, onChange) {
    Object.assign(this, { name, onChange, state: newGame(), peers: 0, seen: 0, gone: false, chain: Promise.resolve() });
    this.ready = new Promise((ok) => (this.gotKey = ok));
    this.wake = () => { if (!document.hidden && !this.left) this.open(); };
  }
  static async create(name, mode, onChange) { const r = new Room(name, onChange); r.first = mode; await r.begin(await post("")); return r; }
  static async join(code, name, onChange) { const r = new Room(name, onChange); await r.begin(await post(`/${encodeURIComponent(code)}/join`)); return r; }
  static saved() { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } }
  static async resume(onChange) {
    const s = Room.saved(), r = new Room(s.name, onChange);
    Object.assign(r, { code: s.code, token: s.token, me: s.me, first: s.first, resumed: true });
    r.secret = await crypto.subtle.importKey("jwk", s.jwk, EC, true, ["deriveKey"]);
    r.listen(); return r;
  }
  async begin({ code, token, me }) {
    Object.assign(this, { code, token, me });
    const pair = await crypto.subtle.generateKey(EC, true, ["deriveKey"]);
    this.secret = pair.privateKey;
    const jwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
    sessionStorage.setItem(KEY, JSON.stringify({ code, token, me, jwk, name: this.name, first: this.first }));
    await this.post("k" + b64(await crypto.subtle.exportKey("raw", pair.publicKey)));
    this.listen();
  }
  listen() { document.addEventListener("visibilitychange", this.wake); this.open(); }
  open() {
    this.es?.close();
    const es = (this.es = new EventSource(`/api/rooms/${this.code}/events?token=${this.token}&after=${this.seen}`));
    es.onmessage = (e) => { const id = Number(e.lastEventId); this.chain = this.chain.then(() => this.take(id, JSON.parse(e.data))).catch(() => {}); };
    es.addEventListener("peers", (e) => { this.peers = Number(e.data); this.onChange(this); });
    es.onerror = () => { if (es.readyState === EventSource.CLOSED && es === this.es) this.check(); };
  }
  // A closed stream can also mean a page reload or a server restart, so ask before giving up.
  async check() {
    const stop = new AbortController();
    let status = 0;
    try { status = (await fetch(`/api/rooms/${this.code}/events?token=${this.token}&after=${this.seen}`, { signal: stop.signal })).status; } catch { /* offline: try again below */ }
    stop.abort();
    if (this.left) return;
    if (status === 403 || status === 404) { this.gone = true; this.leave(); this.onChange(this); }
    else setTimeout(() => { if (!this.left) this.open(); }, 2000);
  }
  async take(id, [from, data]) {
    if (id <= this.seen) return;
    this.seen = id;
    if (data[0] === "k") {
      if (from === this.me || this.key) return;
      const pub = await crypto.subtle.importKey("raw", un64(data.slice(1)), EC, false, []);
      this.key = await crypto.subtle.deriveKey({ name: "ECDH", public: pub }, this.secret, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
      this.gotKey();
      // After a reload the log is still replaying, so give it a moment before filling gaps.
      setTimeout(() => {
        if (!this.state.names[this.me]) this.send({ t: "name", n: this.name });
        if (this.me === 0 && this.state.g === 0) this.send({ t: "start", g: 1, mode: this.first });
      }, this.resumed ? 1000 : 0);
      return;
    }
    const raw = un64(data.slice(1));
    const text = await crypto.subtle.decrypt({ name: "AES-GCM", iv: raw.slice(0, 12) }, this.key, raw.slice(12));
    this.apply(from, JSON.parse(new TextDecoder().decode(text)));
  }
  apply(from, m) { const s = reduce(this.state, from, m); if (s !== this.state) { this.state = s; this.onChange(this); } }
  // Sends run one at a time so the shared log keeps this phone's order.
  send(m) {
    this.out = (this.out ?? Promise.resolve()).then(async () => {
      await this.ready;
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, this.key, new TextEncoder().encode(JSON.stringify(m)));
      const all = new Uint8Array(12 + ct.byteLength); all.set(iv); all.set(new Uint8Array(ct), 12);
      await this.post("e" + b64(all));
    }).catch(() => {});
    return this.out;
  }
  async post(data) {
    for (let i = 0; ; i++) {
      try { return await post(`/${this.code}/send`, { token: this.token, data }); }
      catch (e) { if (e.status || i > 4) throw e; await new Promise((r) => setTimeout(r, 600 * 2 ** i)); }
    }
  }
  leave() { this.left = true; this.es?.close(); document.removeEventListener("visibilitychange", this.wake); sessionStorage.removeItem(KEY); }
}
