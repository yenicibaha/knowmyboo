// Small headless-browser driver over the DevTools protocol, no dependencies. Used by e2e.mjs and the launch kit.
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, readdirSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
export async function launch() {
  const cache = join(homedir(), "Library/Caches/ms-playwright"), shell = readdirSync(cache).filter((d) => d.startsWith("chromium_headless_shell")).at(-1);
  const bin = execFileSync("find", [join(cache, shell), "-type", "f", "-name", "*headless*shell*", "-perm", "+111"]).toString().split("\n")[0];
  const chrome = spawn(bin, ["--remote-debugging-port=0", "--hide-scrollbars", "--force-color-profile=srgb", `--user-data-dir=${mkdtempSync(join(tmpdir(), "ykb-"))}`, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  process.once("exit", () => chrome.kill()); // also after a crash, so no browser is left behind
  for (const s of ["SIGINT", "SIGTERM", "SIGHUP"]) process.once(s, () => process.exit(1));
  const url = await new Promise((ok) => chrome.stderr.on("data", (d) => { const m = /(ws:\/\/\S+)/.exec(d); if (m) ok(m[1]); }));
  const ws = new WebSocket(url); await new Promise((ok) => (ws.onopen = ok));
  let id = 0; const wait = new Map(), on = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { wait.get(m.id)(m); wait.delete(m.id); } else on.get(m.sessionId)?.(m); };
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => { wait.set(++id, (m) => (m.error ? no(new Error(`${method}: ${m.error.message}`)) : ok(m.result))); ws.send(JSON.stringify({ id, method, params, sessionId })); });
  async function page({ width = 390, height = 844, dpr = 2, lang = "tr" } = {}) {
    const { browserContextId } = await send("Target.createBrowserContext"), { targetId } = await send("Target.createTarget", { url: "about:blank", browserContextId });
    const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true }), cdp = (m, p) => send(m, p, sessionId), errors = [], requests = [];
    on.set(sessionId, (m) => {
      if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
      if (m.method === "Network.requestWillBeSent") requests.push(m.params.request.url);
    });
    await cdp("Runtime.enable"); await cdp("Network.enable"); await cdp("Page.enable");
    await cdp("Emulation.setLocaleOverride", { locale: lang }).catch(() => {});
    await cdp("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: dpr, mobile: width < 700 });
    // Typed helpers inside the page: K(text) clicks a button, T() reads the screen, W(ms) waits, U(fn) waits until true.
    await cdp("Page.addScriptToEvaluateOnNewDocument", { source: `Object.defineProperty(navigator,'webdriver',{get:()=>true});Object.defineProperty(navigator,'language',{get:()=>'${lang}'});window.T=()=>document.querySelector('#app')?.innerText??'';window.K=t=>{const b=[...document.querySelectorAll('main button,dialog button')].find(b=>b.innerText.includes(t));if(!b)throw Error('no button '+t+' in: '+T().slice(0,160));b.click()};window.W=ms=>new Promise(r=>setTimeout(r,ms));window.U=async(f,ms=9000)=>{const e=Date.now()+ms;while(!f()){if(Date.now()>e)throw Error('timeout: '+f+' in: '+T().slice(0,200));await W(40)}};navigator.canShare=()=>true;navigator.share=async d=>{window.shared=d};window.confirm=()=>true;` });
    const js = async (expression) => { const r = await cdp("Runtime.evaluate", { expression: `(async()=>{${expression}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception.description); return r.result.value; };
    const open = async (u) => { await cdp("Page.navigate", { url: "about:blank" }); await cdp("Page.navigate", { url: u }); await js("await new Promise(r=>document.readyState==='complete'?r():addEventListener('load',r));"); await js("await W(250)"); };
    const shot = async (o = {}) => Buffer.from((await cdp("Page.captureScreenshot", { format: "png", ...o })).data, "base64");
    return { cdp, js, open, shot, errors, requests };
  }
  return { page, close: () => { ws.close(); chrome.kill(); } };
}
