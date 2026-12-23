// Is the internet really off? navigator.onLine says "on" while any cable, dock or virtual network is up, so ask for real:
// load an empty style sheet from our own site. The address is fixed apart from a counter and nothing is attached to it.
export const net = { online: true, failed: 0 }; // failed: tries in a row that did not get through
const EVERY = 1500, LIMIT = 4000;
let seen = () => {}, active = false, timer, seq = 0, settled = 0;
export const watch = (f) => { seen = f; };
function settle(n, ok) {
  if (n < settled) return; // a newer try already gave the answer
  settled = n;
  const changed = net.online !== ok;
  net.online = ok; net.failed = ok ? 0 : net.failed + 1;
  seen(changed);
}
export function check() {
  clearTimeout(timer);
  const n = ++seq, link = document.createElement("link");
  return new Promise((done) => {
    let open = true;
    const end = (ok) => {
      // An answer after the limit may mean the connection is back, or just that it was on its way. A new try tells which.
      if (!open) { if (ok && active) check(); return; }
      settle(n, ok); open = false; clearTimeout(limit); done(ok);
      if (active) { clearTimeout(timer); timer = setTimeout(check, EVERY); }
    };
    const limit = setTimeout(() => end(false), LIMIT);
    link.onload = () => { link.remove(); end(true); };
    link.onerror = () => { link.remove(); end(false); };
    link.rel = "stylesheet"; link.media = "print"; link.href = `/ping.css?${n}`;
    document.head.append(link);
  });
}
export function start() { if (!active) { active = true; check(); } }
export function stop() { active = false; clearTimeout(timer); }
addEventListener("offline", () => { if (active) check(); });
// Assume the worst as soon as the device reports a connection; the next try corrects it if nothing gets through.
addEventListener("online", () => { settle(++seq, true); if (active) check(); });
addEventListener("visibilitychange", () => { if (active && !document.hidden) check(); });
