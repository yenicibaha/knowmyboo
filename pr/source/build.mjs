// Renders the launch videos and images. Usage: node pr/source/build.mjs [stills|screens|preview|<video id>]
// Needs ffmpeg and a Playwright headless shell. "screens" also needs `node dev.js` running.
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync, readdirSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
const here = import.meta.dirname, out = join(here, ".."), what = process.argv[2] ?? "stills", FPS = 30;
const cache = join(homedir(), "Library/Caches/ms-playwright");
const shell = readdirSync(cache).filter((d) => d.startsWith("chromium_headless_shell")).at(-1);
const bin = execFileSync("find", [join(cache, shell), "-type", "f", "-name", "*headless*shell*", "-perm", "+111"]).toString().split("\n")[0];
const chrome = spawn(bin, ["--remote-debugging-port=0", "--hide-scrollbars", "--force-color-profile=srgb", `--user-data-dir=${mkdtempSync(join(tmpdir(), "pr-"))}`, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const port = await new Promise((ok) => chrome.stderr.on("data", (d) => { const m = /127\.0\.0\.1:(\d+)/.exec(d); if (m) ok(m[1]); }));
const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((ok) => (ws.onopen = ok));
let id = 0; const wait = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); wait.get(m.id)?.(m); wait.delete(m.id); };
const cdp = (method, params = {}) => new Promise((ok) => { wait.set(++id, ok); ws.send(JSON.stringify({ id, method, params })); });
const js = async (expression) => { const r = (await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result; if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception.description); return r.result.value; };
const size = (width, height, dpr = 1) => cdp("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: dpr, mobile: dpr > 1 });
const shot = async (o = { format: "png" }) => Buffer.from((await cdp("Page.captureScreenshot", o)).result.data, "base64");
const open = async (url) => { await cdp("Page.navigate", { url }); await new Promise((r) => setTimeout(r, 1200)); };

// The same melodies as the app, rendered to a WAV file.
async function music(track, len, file) {
  globalThis.document = { addEventListener() {} };
  const { TRACKS } = await import("../../public/music.js"), m = TRACKS[track], SR = 44100, buf = new Float32Array(Math.ceil(len * SR));
  const note = (f, at, gain, dur) => { for (let i = 0; i < dur * SR; i++) { const j = Math.floor(at * SR) + i; if (j >= buf.length) return; const t = i / SR, p = 2 * Math.PI * f * t; buf[j] += gain * Math.min(1, t / 0.02) * Math.exp(-3.2 * t / dur) * (Math.sin(p) + 0.25 * Math.sin(2 * p)); } };
  for (let s = 0, t = 0; t < len; s++, t += m.step / 1000) { note(m.melody[s % 16], t, 0.2, 1.6); if (s % 4 === 0) { const b = m.bass[(s % 16) / 4]; note(b, t, 0.2, 2.8); note(b * 1.5, t, 0.07, 2.6); } }
  const pcm = Buffer.alloc(44 + buf.length * 2);
  pcm.write("RIFF", 0); pcm.writeUInt32LE(36 + buf.length * 2, 4); pcm.write("WAVEfmt ", 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22); pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 2, 28); pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34); pcm.write("data", 36); pcm.writeUInt32LE(buf.length * 2, 40);
  buf.forEach((v, i) => pcm.writeInt16LE(Math.max(-1, Math.min(1, v * Math.min(1, (buf.length - i) / SR))) * 32000, 44 + i * 2));
  writeFileSync(file, pcm);
}

for (const d of ["videolar", "gorseller", "ekranlar"]) mkdirSync(join(out, d), { recursive: true });
if (what === "screens") {
  await size(390, 844, 3);
  const base = "http://localhost:4031", click = (t) => `[...document.querySelectorAll('#app button')].find(b=>b.textContent.includes(${JSON.stringify(t)})).click()`;
  const save = async (name) => { await new Promise((r) => setTimeout(r, 1300)); writeFileSync(join(out, "ekranlar", `${name}.png`), await shot()); };
  const { encodeLink } = await import("../../public/core.js");
  await open(base); await js("localStorage.setItem('lang','tr')"); await open(base + "/?1"); await save("1-ana-sayfa");
  await js(click("2026 Karnesi")); await js(click("Tek telefonda")); await js(`document.querySelectorAll('input').forEach((x,i)=>x.value=['Ece','Mert'][i])`); await js(click("Başla")); await save("2-soru");
  await open(`${base}/?2#karne=${encodeLink({ v: 1, m: "karne", a: "Ece", b: "Mert", x: [0, 1, 0, 0, 2, 0, 0, 1, 2, 3], y: [1, 1, 0, 0, 2, 0, 0, 1, 1, 3] })}`); await save("3-sonuc");
  await open(base + "/whatsapp"); await js(click("Örnek")); await new Promise((r) => setTimeout(r, 900)); await js(click("yılını say")); await save("4-whatsapp-tahmin");
  await js("document.querySelectorAll('.duo button')[1].click()"); await save("5-whatsapp-cevap");
} else {
  await size(1080, 1920); await open("file://" + join(here, "scenes.html"));
  const info = await js("info()");
  if (what === "stills") for (const s of info.stills) { await size(1080, await js(`still("${s}")`)); writeFileSync(join(out, "gorseller", `${s}.png`), await shot()); }
  else if (what === "preview") {
    // One contact sheet per video, for checking the layout before a full render.
    for (const v of info.videos) { const dir = mkdtempSync(join(tmpdir(), "pv-")), n = 12; for (let i = 0; i < n; i++) { await js(`frame("${v.id}",${((i + 0.8) * v.len) / n})`); writeFileSync(join(dir, `${String(i).padStart(2, "0")}.png`), await shot()); } execFileSync("ffmpeg", ["-y", "-v", "error", "-i", join(dir, "%02d.png"), "-vf", "scale=270:-1,tile=6x2", "-frames:v", "1", join(process.argv[3], `${v.id}.png`)]); }
  } else {
    const v = info.videos.find((x) => x.id === what), wav = join(mkdtempSync(join(tmpdir(), "au-")), "m.wav"); await music(v.track, v.len, wav);
    const ff = spawn("ffmpeg", ["-y", "-v", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(FPS), "-i", "-", "-i", wav, "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-crf", "18", "-preset", "medium", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "aac", "-b:a", "160k", "-af", "loudnorm=I=-16:TP=-1.5", "-ar", "44100", "-shortest", "-movflags", "+faststart", join(out, "videolar", `${v.id}.mp4`)], { stdio: ["pipe", "inherit", "inherit"] });
    for (let i = 0; i < Math.round(v.len * FPS); i++) { await js(`frame("${v.id}",${i / FPS})`); if (!ff.stdin.write(await shot({ format: "jpeg", quality: 95 }))) await new Promise((r) => ff.stdin.once("drain", r)); }
    ff.stdin.end(); await new Promise((r) => ff.on("close", r));
  }
}
ws.close(); chrome.kill();
