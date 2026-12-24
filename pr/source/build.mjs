// Renders the launch videos and images. Usage: node pr/source/build.mjs screens | stills | og | preview <dir> [video id] | <video id>
// Needs ffmpeg and a Playwright headless shell. Run "screens" first.
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { launch } from "../../test/browser.mjs";
import { demoChat } from "../../public/chat.js";
const here = import.meta.dirname, out = join(here, ".."), what = process.argv[2] ?? "stills", FPS = 30;
const browser = await launch();

// The same melodies as the app, rendered to a WAV file.
async function music(track, len, cues, file, voices = []) {
  globalThis.document = { addEventListener() {} };
  const { TRACKS } = await import("../../public/music.js"), m = TRACKS[track], SR = 44100, buf = new Float32Array(Math.ceil(len * SR));
  const note = (f, at, gain, dur) => { for (let i = 0; i < dur * SR; i++) { const j = Math.floor(at * SR) + i; if (j >= buf.length) return; const t = i / SR, p = 2 * Math.PI * f * t; buf[j] += gain * Math.min(1, t / 0.02) * Math.exp(-3.2 * t / dur) * (Math.sin(p) + 0.25 * Math.sin(2 * p)); } };
  for (let s = 0, t = 0; t < len; s++, t += m.step / 1000) { note(m.melody[s % 16], t, 0.2, 1.6); if (s % 4 === 0) { const b = m.bass[(s % 16) / 4]; note(b, t, 0.2, 2.8); note(b * 1.5, t, 0.07, 2.6); } }
  // Scene changes, countdown ticks and reveals. f(t) is one short sound.
  const sounds = {
    hit: [0.35, (t) => 0.5 * Math.exp(-14 * t) * Math.sin(2 * Math.PI * (70 * t + 9 * (1 - Math.exp(-30 * t))))],
    tick: [0.08, (t) => 0.32 * Math.exp(-60 * t) * Math.sin(2 * Math.PI * 1250 * t)],
    pop: [0.14, (t) => 0.4 * Math.exp(-28 * t) * Math.sin(2 * Math.PI * (320 * t + 1500 * t * t))],
    boom: [1.3, (t) => 0.55 * Math.exp(-4 * t) * (Math.random() * 2 - 1) * (0.35 + 0.65 * Math.exp(-9 * t)) + 0.6 * Math.exp(-7 * t) * Math.sin(2 * Math.PI * 52 * t)],
    ding: [1.1, (t) => 0.2 * Math.exp(-4.5 * t) * (Math.sin(2 * Math.PI * 1046.5 * t) + 0.6 * Math.sin(2 * Math.PI * 1568 * t))],
  };
  for (const [at, name] of cues) { const [dur, f] = sounds[name]; for (let i = 0; i < dur * SR; i++) { const j = Math.floor(at * SR) + i; if (j < buf.length) buf[j] += f(i / SR) * Math.min(1, i / 60); } }
  if (voices.length) {
    const talk = new Float32Array(buf.length); let g = 1;
    for (const v of voices) v.pcm.forEach((x, i) => { const j = Math.floor(v.at * SR) + i; if (j < buf.length) talk[j] += x; });
    const busy = (i) => voices.some((v) => i > (v.at - 0.15) * SR && i < v.at * SR + v.pcm.length + 0.1 * SR);
    for (let i = 0, b = false; i < buf.length; i++) { if (i % 441 === 0) b = busy(i); g += ((b ? 0.24 : 0.75) - g) * 0.00012; buf[i] = buf[i] * g + talk[i]; }
  }
  const pcm = Buffer.alloc(44 + buf.length * 2);
  pcm.write("RIFF", 0); pcm.writeUInt32LE(36 + buf.length * 2, 4); pcm.write("WAVEfmt ", 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22); pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 2, 28); pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34); pcm.write("data", 36); pcm.writeUInt32LE(buf.length * 2, 40);
  buf.forEach((v, i) => pcm.writeInt16LE(Math.max(-1, Math.min(1, v * Math.min(1, (buf.length - i) / SR))) * 32000, 44 + i * 2));
  writeFileSync(file, pcm);
}

// Cuts one spoken line out of a take and brings every line to the same loudness.
function clip([take, from, to]) {
  const a = Math.max(0, from - 0.05), raw = execFileSync("ffmpeg", ["-v", "error", "-i", join(out, "sesler/ham", `${take}.mp3`), "-ss", String(a), "-t", String(to - a + 0.12), "-ac", "1", "-ar", "44100", "-f", "f32le", "-"], { maxBuffer: 1e8 });
  const x = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)); let sum = 0, n = 0, peak = 0;
  for (const v of x) { if (Math.abs(v) > 0.01) { sum += v * v; n++; } peak = Math.max(peak, Math.abs(v)); }
  const g = Math.min(0.16 / Math.sqrt(sum / n), 0.95 / peak);
  return x.map((v, i) => v * g * Math.min(1, i / 400, (x.length - i) / 1500));
}
const loud = (x) => Array.from({ length: Math.ceil(x.length / 1470) }, (_, f) => { let s = 0; for (let i = f * 1470; i < Math.min(x.length, (f + 1) * 1470); i++) s += x[i] * x[i]; return Math.min(1, Math.sqrt(s / 1470) * 4.2); });

for (const d of ["videolar", "gorseller", "ekranlar"]) mkdirSync(join(out, d), { recursive: true });
if (what === "screens") {
  const dev = spawn("node", [join(here, "../../dev.js")], { env: { ...process.env, PORT: 4038 }, stdio: "inherit" }); await new Promise((r) => setTimeout(r, 1500));
  process.on("exit", () => dev.kill());
  const base = "http://localhost:4038", size = { width: 390, height: 844, dpr: 3 };
  const save = async (p, name, tall = false) => {
    await p.js("await W(1300)");
    const h = tall ? await p.js("return Math.min(2000,document.documentElement.scrollHeight)") : 844;
    writeFileSync(join(out, "ekranlar", `${name}.png`), await p.shot({ captureBeyondViewport: true, clip: { x: 0, y: 0, width: 390, height: h, scale: 1 } }));
  };
  const step = "await W(260)", names = "const i=document.querySelectorAll('input[type=text]');i[0].value='Ece';i[1].value='Mert';K('Başla');";
  await Promise.all([
    (async () => {
      const p = await browser.page(size); await p.open(base); await save(p, "1-ana-sayfa", true);
      await p.js("K('Sevgi ve');"); await save(p, "2-mod");
      await p.open(base); await p.js("K('Kim Daha?');document.querySelector('.check input').click();K('Tek telefonda');" + names); await save(p, "3-soru");
      await p.js("document.querySelector('.opt').click()"); await save(p, "4-tahmin");
      await p.js(`let n=0;while(!T().includes('Telefonu ver')){document.querySelectorAll('.opt')[n++%2].click();${step}}K('Telefon bende');n=0;while(!T().includes('Zaman kapsülü')){document.querySelectorAll('.opt')[n++%7===3?1:(n>>1)%2].click();${step}}`); await save(p, "5-sonuc", true);
    })(),
    (async () => {
      const p = await browser.page(size), q = await browser.page(size); await p.open(base);
      await p.js("K('Sevgi ve');document.querySelector('.check input').click();K('İki telefonda');document.querySelector('input').value='Ece';K('Oda kur');await U(()=>document.querySelector('.code'));K('Daveti gönder');await W(50)");
      await q.open(await p.js("return shared.url")); await q.js("document.querySelector('input').value='Mert';K('Odaya gir');await U(()=>document.querySelector('.opt'))");
      await p.js("document.querySelectorAll('.opt')[2].click();await W(900);document.querySelectorAll('.opt')[2].click()"); await q.js("await U(()=>document.querySelector('.seat.done'))"); await save(q, "6-canli-b");
      await q.js("document.querySelectorAll('.opt')[2].click();await W(900);document.querySelectorAll('.opt')[2].click()"); await p.js("await U(()=>document.querySelector('.reveal'))"); await save(p, "6-canli-a");
    })(),
    (async () => {
      const p = await browser.page(size); await p.open(base + "/whatsapp"); await save(p, "7-whatsapp", true); await p.js("K('Telefon')"); await save(p, "17-dosyayi-al", true);
      for (let i = 0; i < 4; i++) { const c = await p.js(`const b=document.querySelectorAll('.how svg')[${i}].getBoundingClientRect();return {x:b.x,y:b.y+scrollY,width:b.width,height:b.height,scale:2}`); writeFileSync(join(out, "ekranlar", `rehber-${i + 1}.png`), await p.shot({ captureBeyondViewport: true, clip: c })); }
      await p.open(base + "/whatsapp"); await p.js("document.querySelector('.safe').scrollIntoView({block:'center'})"); await save(p, "8-whatsapp-kanit", true);
      await p.js("K('Örnek');await U(()=>T().includes('yılını say'));K('yılını say');await U(()=>document.querySelector('.duo button'))"); await save(p, "9-whatsapp-tahmin");
      await p.js("let n=0;await U(()=>{if(document.querySelector('.list .row'))return true;const b=document.querySelectorAll('.duo button');(b.length?b[n++%2]:document.querySelector('main .main')).click();return false},20000)"); await save(p, "10-whatsapp-karne", true);
      // A made-up chat, given the way a real one is: agreement, internet off, file, result with the evidence panel.
      const chat = join(mkdtempSync(join(tmpdir(), "ykb-chat-")), "chat.txt"); writeFileSync(chat, demoChat("tr"));
      const net = (on) => p.cdp("Network.emulateNetworkConditions", { offline: !on, latency: 0, downloadThroughput: on ? -1 : 0, uploadThroughput: on ? -1 : 0 });
      await p.cdp("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
      await p.open(base + "/whatsapp"); await p.js("document.querySelector('.devices button')?.click();K('sözleşmeye geç');document.querySelector('main input[type=checkbox]').click()"); await save(p, "12-sozlesme", true);
      await p.js("K('Devam et')"); await save(p, "13-interneti-kapat"); await net(false); await p.js("await U(()=>document.querySelector('input[type=file]'))"); await p.js("await W(3000)"); await save(p, "14-dosyayi-sec");
      const { root } = await p.cdp("DOM.getDocument"), { nodeId } = await p.cdp("DOM.querySelector", { nodeId: root.nodeId, selector: "input[type=file]" }); await p.cdp("DOM.setFileInputFiles", { nodeId, files: [chat] });
      await p.js("await U(()=>T().includes('yılını say'));K('yılını say');let n=0;await U(()=>{if(document.querySelector('.list .row'))return true;const b=document.querySelectorAll('.duo button');(b.length?b[n++%2]:document.querySelector('main .main')).click();return false},20000);document.querySelector('.proof').scrollIntoView({block:'center'})"); await p.js("await W(1300)");
      const y = await p.js("return Math.max(0,document.querySelector('.proof').parentElement.getBoundingClientRect().top+scrollY-90)"); writeFileSync(join(out, "ekranlar", "15-kanit.png"), await p.shot({ captureBeyondViewport: true, clip: { x: 0, y, width: 390, height: 844, scale: 1 } }));
      await net(true); await new Promise((r) => setTimeout(r, 3500)); await save(p, "16-silindi");
    })(),
    (async () => {
      const p = await browser.page(size); await p.open(base);
      await p.js("K('Kendi Sorularınız');const i=[...document.querySelectorAll('main input[type=text]')];['Pazar sabahı ne isterim?','Uzun kahvaltı','Uyumaya devam'].forEach((v,k)=>{i[k].value=v;i[k].dispatchEvent(new Event('input'))})"); await save(p, "11-kendi-sorulari");
    })(),
  ]);
} else {
  const page = await browser.page({ width: 1080, height: 1920, dpr: 1 }), { shot } = page, js = (x) => page.js(`return ${x}`);
  const size = (width, height) => page.cdp("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
  await page.open("file://" + join(here, "scenes.html"));
  await page.js("await ready()");
  const info = await js("info()"), voices = {};
  for (const v of info.videos.filter((x) => x.voices && (!process.argv[3] || what !== "preview" || !process.argv[4] || process.argv[4] === x.id))) { voices[v.id] = v.voices.map((c) => ({ at: c.at, pcm: clip(c.clip) })); await js(`(ENV["${v.id}"]=${JSON.stringify(voices[v.id].map((c) => loud(c.pcm)))},0)`); }
  if (what === "stills") for (const s of info.stills) { await size(1080, await js(`still("${s}")`)); writeFileSync(join(out, "gorseller", `${s}.png`), await shot()); }
  else if (what === "og") { await size(1200, 630); await js("og()"); writeFileSync(join(here, "../../public/og.png"), await shot()); }
  else if (what === "preview") {
    // One contact sheet per video, for checking the layout before a full render.
    for (const v of info.videos.filter((x) => !process.argv[4] || x.id === process.argv[4])) { const dir = mkdtempSync(join(tmpdir(), "pv-")), n = 12; for (let i = 0; i < n; i++) { await js(`frame("${v.id}",${((i + 0.8) * v.len) / n})`); writeFileSync(join(dir, `${String(i).padStart(2, "0")}.png`), await shot()); } execFileSync("ffmpeg", ["-y", "-v", "error", "-i", join(dir, "%02d.png"), "-vf", "scale=270:-1,tile=6x2", "-frames:v", "1", join(process.argv[3], `${v.id}.png`)]); }
  } else {
    const v = info.videos.find((x) => x.id === what), wav = join(mkdtempSync(join(tmpdir(), "au-")), "m.wav"); await music(v.track, v.len, v.cues, wav, voices[v.id]);
    const ff = spawn("ffmpeg", ["-y", "-v", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(FPS), "-i", "-", "-i", wav, "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-crf", "18", "-preset", "medium", "-threads", "3", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "aac", "-b:a", "160k", "-af", "loudnorm=I=-16:TP=-1.5", "-ar", "44100", "-shortest", "-movflags", "+faststart", join(out, "videolar", `${v.id}.mp4`)], { stdio: ["pipe", "inherit", "inherit"] });
    for (let i = 0; i < Math.round(v.len * FPS); i++) { await js(`frame("${v.id}",${i / FPS})`); if (!ff.stdin.write(await shot({ format: "jpeg", quality: 95 }))) await new Promise((r) => ff.stdin.once("drain", r)); }
    ff.stdin.end(); await new Promise((r) => ff.on("close", r));
  }
}
browser.close(); process.exit();
