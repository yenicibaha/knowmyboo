// Plays the whole site in a real browser. Usage: node test/e2e.mjs [https://address]
// Without an address it starts dev.js itself. Screens go to $SHOTS when set.
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { launch } from "./browser.mjs";
let base = process.argv[2]?.replace(/\/$/, ""), dev;
if (!base) { dev = spawn("node", [join(import.meta.dirname, "../dev.js")], { env: { ...process.env, PORT: 4039 }, stdio: "inherit" }); base = "http://localhost:4039"; await new Promise((r) => setTimeout(r, 700)); }
const b = await launch(), snap = async (p, n) => process.env.SHOTS && writeFileSync(join(process.env.SHOTS, `${n}.png`), await p.shot());
const auto = (k) => `let c=0,last='';while(!T().includes('Zaman kapsülü')){const o=[...document.querySelectorAll('.opt')];const s=T().slice(0,200);if(o.length&&!o[0].disabled&&s!==last){last=s;o[(c++*${k})%o.length].click()}await W(60);if(c>60)throw Error('stuck '+T())}`;
const names = (x, y) => `const i=document.querySelectorAll('input[type=text]');i[0].value='${x}';i[1].value='${y}';K('Başla');`;

const tests = {
  async "same phone with guessing, card, capsule, history"() {
    const p = await b.page(); await p.open(base); assert.equal(await p.js("return document.querySelector('h1').innerText"), "Know My BOO!"); await snap(p, "home");
    await p.js("K('Kim Daha?');if(document.querySelector('.check input').checked)throw Error('guessing is on by default');if(/link/i.test(T()))throw Error('link play is offered');document.querySelector('.check input').click();K('Tek telefonda');" + names("Ece", "Mert") + "await W(50)"); await snap(p, "q1");
    await p.js("document.querySelector('.opt').click();await U(()=>T().includes('Sence Mert'))"); await snap(p, "guess");
    await p.js(`let n=0;while(!T().includes('Telefonu ver')){document.querySelectorAll('.opt')[n++%2].click();await W(n%2?760:260)}K('Telefon bende');n=0;while(!T().includes('Zaman kapsülü')){document.querySelectorAll('.opt')[n++%3%2].click();await W(n%2?760:260)}await W(1100)`);
    const t = await p.js("return T()"); assert.match(t, /%\d+/); assert.match(t, /Ece bildi/); assert.match(t, /%\d+ aynı düşünüyorsunuz/); assert.doesNotMatch(t, /falınız|Yeni fal/); assert.match(t, /Aynı cevaplar \(\d+\)/); await snap(p, "result");
    await p.js("K('Kartı paylaş')"); const pick = await p.js("const c=[...document.querySelectorAll('#sheet input')],pic=()=>document.querySelector('#sheet img').src,was=pic(),n=()=>c.filter(x=>x.checked).length,first=n();if(first>=4&&c.length>4&&!c.filter(x=>!x.checked).every(x=>x.disabled))throw Error('more than four can be picked');c.find(x=>x.checked).click();return [c.length>=3,first-n(),was!==pic(),c.some(x=>x.disabled)]");
    assert.deepEqual(pick, [true, 1, true, false]); await snap(p, "card-sheet");
    assert.equal(await p.js("const s=new Set();for(const b of document.querySelectorAll('.themes button')){b.click();if(b.ariaPressed!=='true'||document.querySelectorAll('.themes [aria-pressed=true]').length!==1)throw Error('theme state');s.add(document.querySelector('#sheet img').src)}document.querySelector('.themes button').click();return s.size"), 6); await p.js("K('Kapat')");
    const size = await p.js("K('Kartı paylaş');K('Paylaş');await U(()=>window.shared);const i=new Image();i.src=URL.createObjectURL(shared.files[0]);await i.decode();return [i.naturalWidth,i.naturalHeight]"); assert.deepEqual(size, [1080, 1920]);
    if (process.env.SHOTS) writeFileSync(join(process.env.SHOTS, "card.png"), Buffer.from(await p.js("return new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result.split(',')[1]);f.readAsDataURL(shared.files[0])})"), "base64"));
    const ics = await p.js("const o=URL.createObjectURL;let got;URL.createObjectURL=x=>{got=x;return o(x)};document.querySelector('textarea').value='Birlikte; çok, uzun bir not '.repeat(8);K('Takvime ekle');return got.text()");
    assert.match(ics, /BEGIN:VEVENT\r\n/); assert.match(ics, /DTSTART:20\d\d0214T200000/); assert.ok(ics.split("\r\n").every((l) => Buffer.byteLength(l) <= 75));
    await p.js("localStorage.setItem('past','[{\"a\":\"Ece\",\"b\":\"Mert\"}]')"); await p.open(base); assert.doesNotMatch(await p.js("return T()"), /Eski karne|Ece \+ Mert/); assert.equal(await p.js("return localStorage.getItem('past')"), null);
    return p;
  },
  async "one tap per question by default"() {
    const p = await b.page(); await p.open(base);
    const taps = await p.js("K('2026 Karnesi');K('Tek telefonda');" + names("Mert", "Ece") + "if(!/Şimdi Mert cevaplıyor[\\s\\S]*sıra: Ece/.test(T()))throw Error('order is not explained');if(/\\d\\. adım/.test(T()))throw Error('guess step shown');let n=0;while(!T().includes('Telefonu ver')){document.querySelectorAll('.opt')[0].click();n++;await W(260)}return n");
    assert.equal(taps, 10); await p.js("K('Telefon bende');" + auto(1).replace("await W(60)", "await W(260)")); assert.doesNotMatch(await p.js("return T()"), /Ece bildi|Kaybeden/); 
    // Mert plays first but Ece gets the orange circle, on the page and on the card. The home page goes back to the default.
    const colors = () => p.js("return [...document.querySelectorAll('.venn i')].map(x=>getComputedStyle(x).backgroundColor).join('|')");
    assert.equal(await colors(), "rgb(61, 90, 254)|rgb(255, 75, 58)");
    assert.deepEqual(await p.js("K('Kartı paylaş');K('Paylaş');await U(()=>window.shared);const i=new Image();i.src=URL.createObjectURL(shared.files[0]);await i.decode();const c=document.createElement('canvas');c.width=1080;c.height=1920;const x=c.getContext('2d');x.drawImage(i,0,0);const d=x.getImageData(0,490,1080,1).data;const at=[...Array(1080).keys()].filter(q=>d[q*4]===61&&d[q*4+1]===90||d[q*4]===255&&d[q*4+1]===75);return [d[at[0]*4],d[at.at(-1)*4]]"), [61, 255]); await snap(p, "swapped");
    await p.js("document.getElementById('home').click();await W(300)"); assert.equal(await colors(), "rgb(255, 75, 58)|rgb(61, 90, 254)");
    return p;
  },
  async "changing your mind: the page's and the phone's back buttons lead to the chosen mode"() {
    const p = await b.page(); await p.open(base);
    await p.js(`window.confirm=()=>window.yes;window.at=()=>/İki telefonda canlı/.test(T())?'mode '+document.querySelector('h1').innerText:/Bir mod seç/.test(T())?'home':/Partnerin bekleniyor/.test(T())?'room':/Kimler oynuyor|Adın ne/.test(T())?'names':/Şimdi .* cevaplıyor/.test(T())?'quiz':'?';
      window.is=(x)=>U(()=>at()===x,4000).catch(()=>{throw Error('expected '+x+', at '+at())});window.gone=async(x)=>{await W(150);history.back();await is(x);await W(150)}`);
    await p.js("K('Çift Ödülleri');K('Tek telefonda');await is('names');K('Geri');await is('mode Çift Ödülleri');await W(200);K('İki telefonda');await is('names');K('Geri');await is('mode Çift Ödülleri')");
    await p.js("await W(200);K('İki telefonda');await gone('mode Çift Ödülleri');K('Tek telefonda');await gone('mode Çift Ödülleri');await gone('home')");
    await p.js("K('Kim Daha?');K('Modlara dön');K('Günlük Yaşam');K('Tek telefonda');await W(300);await gone('mode Günlük Yaşam');K('Tek telefonda');" + names("Ece", "Mert") + "await is('quiz');await gone('mode Günlük Yaşam')");
    const room = "K('İki telefonda');document.querySelector('main input').value='Ece';K('Oda kur');await is('room');";
    await p.js(room + "K('Vazgeç');await is('mode Günlük Yaşam');await W(200);" + room + "window.yes=false;await W(150);history.back();await W(500);await is('room');window.yes=true;await gone('mode Günlük Yaşam');await gone('home')");
    await p.js("K('Kim Daha?');await gone('home');history.forward();await W(400);await is('home');K('Kim Daha?');await W(200);location.reload()"); await new Promise((r) => setTimeout(r, 1200));
    assert.match(await p.js("return T()"), /Bir mod seç/); await p.js("K('Kim Daha?');await W(200);history.back();await U(()=>/Bir mod seç/.test(T()),3000)");
    return p;
  },
  async "links sent earlier: partner, result link, old and broken links, hostile name"() {
    const p = await b.page(), q = await b.page();
    await q.open(`${base}/#oyna=${Buffer.from(JSON.stringify({ v: 2, m: "karne", n: 10, s: 7, a: "Ece", b: "<img src=x onerror=alert(1)>", x: Array(10).fill(0), p: Array(10).fill(1) })).toString("base64url")}`);
    assert.match(await q.js("return T()"), /tahmin etti/); assert.equal(await q.js("return document.querySelectorAll('main img').length"), 0);
    await q.js("K('Başla');" + auto(1).replace("await W(60)", "await W(260)") + "K('ile paylaş');await W(50)");
    const back = await q.js("return shared.url"), score = await q.js("return T().match(/%\\d+/)[0]"); await p.open(back); assert.ok((await p.js("return T()")).startsWith(score));
    await p.open(`${base}/#oyna=${Buffer.from(JSON.stringify({ v: 1, a: "Eski", b: "Link", x: Array(10).fill(0) })).toString("base64url")}`); assert.match(await p.js("return T()"), /Merhaba Link/);
    await p.open(base + "/#oyna=bozuk"); assert.match(await p.js("return T()"), /bozulmuş/);
    p.errors.push(...q.errors); return p;
  },
  async "live by link: secret stays out of the address, reactions, reload, second game"() {
    const p = await b.page(), q = await b.page(); await p.open(base);
    await p.js("K('Sevgi ve');document.querySelector('.check input').click();K('İki telefonda');document.querySelector('input').value='Ece';K('Oda kur');await U(()=>document.querySelector('.code'));K('Daveti gönder');await W(50)"); await snap(p, "room");
    const url = await p.js("return shared.url"); assert.match(url, /#oda=[A-Z2-9]{5}\.[\w-]{24}$/);
    await q.open(url); assert.equal(await q.js("return location.hash"), "");
    await q.js("document.querySelector('input').value='Mert';K('Odaya gir');await U(()=>document.querySelector('.opt'))"); assert.doesNotMatch(await q.js("return T()"), /beş işaret/);
    await q.js("document.querySelectorAll('.opt')[1].click();await W(800);document.querySelectorAll('.opt')[2].click();");
    await p.js("await U(()=>document.querySelector('.seat.b.done'))"); assert.equal(await p.js("return document.querySelectorAll('.opt.b').length"), 0); await snap(p, "live");
    await p.js("document.querySelectorAll('.opt')[2].click();await W(800);document.querySelectorAll('.opt')[1].click();await U(()=>document.querySelector('.reveal'));await W(900)"); await snap(p, "reveal");
    assert.match(await p.js("return T()"), /Ece bildi[\s\S]*Mert|Mert bildi/);
    await p.js("K('😂')"); await q.js("await U(()=>document.querySelector('.fly'))");
    await q.js("await W(500);document.querySelector('.react .more').click()"); await snap(q, "emojis"); await q.js("K('💔')"); assert.equal(await q.js("return document.getElementById('sheet').open"), false); await p.js("await U(()=>[...document.querySelectorAll('.fly')].some(x=>x.innerText.includes('💔')))");
    await p.open(base); await p.js("await U(()=>document.querySelector('.reveal'))");
    const run = (x, k) => x.js(`window.stop=0;let last='',c=0;while(!T().includes('Zaman kapsülü')){const n=[...document.querySelectorAll('main .main')].find(b=>/Sıradaki soru|Sonucu gör/.test(b.innerText)&&!b.disabled);const s=T().slice(0,260),o=[...document.querySelectorAll('.opt')];if(n&&${k === 1})n.click();else if(o.length&&!o[0].disabled&&s!==last){last=s;o[(c++*${k})%o.length].click()}await W(70)}return T().slice(0,120)`);
    const [x, y] = await Promise.all([run(p, 1), run(q, 2)]); assert.equal(x, y);
    await q.js("K('Birlikte başka');await W(50);K('Yılbaşı Gecesi')"); await p.js("await U(()=>T().includes('Yılbaşı Gecesi')&&document.querySelector('.opt'))");
    p.errors.push(...q.errors); return p;
  },
  async "live taps: the first tap shows, a redraw never swallows a tap"() {
    const p = await b.page({ width: 320, height: 640 }), q = await b.page(); await p.open(base);
    await p.js("K('Kim Daha?');document.querySelector('.check input').click();K('İki telefonda');document.querySelector('main input').value='Ece';K('Oda kur');await U(()=>document.querySelector('.code'));K('Daveti gönder');await U(()=>window.shared)");
    await q.open(await p.js("return shared.url")); await q.js("document.querySelector('main input').value='Mert';K('Odaya gir')"); for (const x of [p, q]) await x.js("await U(()=>document.querySelector('.opt'))");
    assert.match(await p.js("return T()"), /1\. adım/);
    // Read in the same step as the tap: this state lasts only 0.65 seconds.
    assert.match(await p.js("document.querySelectorAll('.opt')[0].click();return document.querySelectorAll('.opt.a:disabled').length+T()"), /^1[\s\S]*Cevabın alındı/); await snap(p, "tap-got");
    await p.js("await U(()=>T().includes('2. adım'))"); assert.match(await p.js("return T()"), /Senin cevabın:\s*Ece/); await snap(p, "tap-guess");
    // Mert's finger is down while Ece finishes, which redraws his screen.
    const [x, y] = await q.js("const r=document.querySelectorAll('.opt')[1].getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]"), mouse = (type) => q.cdp("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mousePressed" ? 1 : 0, clickCount: 1 });
    await mouse("mousePressed"); await p.js("document.querySelectorAll('.opt')[1].click();await U(()=>T().includes('için tahminin: Mert'))"); await snap(p, "tap-wait"); await q.js("await W(500)"); await mouse("mouseReleased");
    await q.js("await U(()=>T().includes('2. adım'),2000)"); assert.match(await q.js("return T()"), /Ece\s+seçti/); assert.ok(await p.js("return document.documentElement.scrollWidth<=innerWidth"));
    p.errors.push(...q.errors); return p;
  },
  async "live by code: both screens show the same signs and the host decides, own questions"() {
    const p = await b.page(), q = await b.page(); await p.open(base);
    await p.js("K('Kendi Sorularınız');const i=[...document.querySelectorAll('main input[type=text]')];['En sevdiğim yemek?','Mantı','Pizza'].forEach((v,k)=>{i[k].value=v;i[k].dispatchEvent(new Event('input'))})"); await snap(p, "editor");
    await p.js("K('Hazır');K('İki telefonda');document.querySelector('input').value='Ece';K('Oda kur');await U(()=>document.querySelector('.code'))");
    const code = await p.js("return document.querySelector('.code').innerText"); await q.open(base);
    await q.js(`document.querySelector('.join input').value='${code.toLowerCase()}';document.querySelector('.join button').click();document.querySelector('input').value='Mert';K('Odaya gir');await U(()=>document.querySelector('.signs'))`);
    await p.js("await U(()=>document.querySelector('.signs')&&T().includes('Mert odaya'))"); await snap(p, "signs");
    assert.equal(await p.js("return document.querySelector('.signs').innerText"), await q.js("return document.querySelector('.signs').innerText"));
    await p.js("K('Aynı, başlayalım')"); await q.js("await U(()=>T().includes('En sevdiğim yemek?')&&document.querySelectorAll('.opt').length===2)");
    p.errors.push(...q.errors); return p;
  },
  async "night mode is gone, old night links do not open"() {
    const p = await b.page(); await p.open(base); assert.doesNotMatch(await p.js("return T()"), /Gece Modu|18\+/); assert.equal(await p.js("return document.querySelectorAll('.tile').length"), 10);
    await p.open(`${base}/#oyna=${Buffer.from(JSON.stringify({ v: 1, m: "night", a: "A", b: "B", x: Array(20).fill(0) })).toString("base64url")}`); assert.match(await p.js("return T()"), /Bir mod seç|link/i); assert.doesNotMatch(await p.js("return T()"), /undefined|Gece Modu/); await snap(p, "old-night-link"); return p;
  },
  async "WhatsApp: self-test blocks everything, file never leaves, wipe on exit"() {
    const p = await b.page(); await p.open(base + "/whatsapp"); await snap(p, "wa");
    assert.match(await p.js("return T()"), /Bu sayfada 0 çerez var/); assert.match(await p.js("return T()"), /Mesajların bu cihazdan çıkmaz, çünkü[^]*www\.knowmyboo\.com/); assert.doesNotMatch(await p.js("return T()"), /Göndermeyi dene/); await snap(p, "wa-proof");
    // The page claims messages never leave the device: every way out must be refused by the browser itself.
    assert.equal(await p.js(`const seen=run=>new Promise(ok=>{const f=()=>ok('blocked');document.addEventListener('securitypolicyviolation',f,{once:true});setTimeout(()=>{document.removeEventListener('securitypolicyviolation',f);ok('open')},600);try{const r=run();r?.catch?.(()=>{})}catch{f()}});
      const out=[];for(const run of [()=>fetch('/health?test'),()=>navigator.sendBeacon('/health?test'),()=>{new Image().src='/og.png?test'},()=>new WebSocket('wss://'+location.host+'/')])out.push(await seen(run));return out.join()`), "blocked,blocked,blocked,blocked");
    assert.equal(await p.js("return document.querySelectorAll('input[type=file]').length"), 0);
    const agree = () => p.js("document.querySelector('.devices button')?.click();K('sözleşmeye geç');document.querySelector('main input[type=checkbox]').click();K('Devam et')");
    await p.js("document.querySelector('.devices button')?.click();K('sözleşmeye geç');K('Devam et')"); assert.match(await p.js("return T()"), /kutuyu işaretle/); assert.match(await p.js("return T()"), /Mesajların bize gelmez[^]*Ona haber ver/); await snap(p, "wa-agreement");
    await p.js("K('Geri')"); await agree();
    const f = join(mkdtempSync(join(tmpdir(), "chat-")), "chat.txt"); const lines = []; for (let i = 0; i < 400; i++) lines.push(`${String((i % 27) + 1).padStart(2, "0")}.${String((i % 11) + 1).padStart(2, "0")}.2026 ${String((i % 14) + 9).padStart(2, "0")}:10 - ${i % 3 ? "Ece" : "+90 532 000 00 00"}: ${i % 5 ? "GIZLIKELIME tamam" : "tamam"}`); writeFileSync(f, lines.join("\n"));
    const wrong = f + ".wrong.txt"; writeFileSync(wrong, "hello");
    const net = (on) => p.cdp("Network.emulateNetworkConditions", { offline: !on, latency: 0, downloadThroughput: on ? -1 : 0, uploadThroughput: on ? -1 : 0 }), inputs = () => p.js("return document.querySelectorAll('input[type=file]').length");
    const give = async (path) => { const { root } = await p.cdp("DOM.getDocument"), { nodeId } = await p.cdp("DOM.querySelector", { nodeId: root.nodeId, selector: "input[type=file]" }); await p.cdp("DOM.setFileInputFiles", { nodeId, files: [path] }); };
    // While the internet is on there is nothing to give a file to.
    assert.match(await p.js("return T()"), /İnterneti kapat![\s\S]*İnternet açık/); assert.equal(await inputs(), 0);
    const before = p.requests.length; await net(false); await p.js("await U(()=>T().includes('İnternet kapalı')&&document.querySelector('input[type=file]'))"); await snap(p, "wa-offline");
    await net(true); await p.js("await U(()=>T().includes('İnternet açık'))"); assert.equal(await inputs(), 0); await net(false); await p.js("await U(()=>document.querySelector('input[type=file]'))");
    await give(wrong); await p.js("await U(()=>T().includes('mesajı bulunamadı'))");
    // The connection returns before the result: the reader and the messages are dropped.
    await give(f); await p.js("await U(()=>T().includes('400 mesaj'))"); await net(true); await p.js("await U(()=>T().includes('İnterneti kapat!'))"); assert.match(await p.js("return document.getElementById('toast').innerText"), /Mesajları sildik/);
    await net(false); await p.js("await U(()=>document.querySelector('input[type=file]'))"); await give(f);
    await p.js("await U(()=>T().includes('400 mesaj'))"); assert.doesNotMatch(await p.js("return [...document.querySelectorAll('input')].map(i=>i.value).join()"), /532/);
    await p.js("K('yılını say');let n=0;await U(()=>{const b=document.querySelector('.duo button,.main');if(!document.querySelector('.list .row'))b?.click();return document.querySelector('.list .row')})");
    // The spare readers are the only thing the page may load, and only when it is back online.
    assert.deepEqual(p.requests.slice(before).filter((u) => !u.startsWith("blob:") && !/\/(chat-worker\.js|chat\.js|ping\.css\?\d+)$/.test(u)), []);
    assert.equal(await p.js("return JSON.stringify({...localStorage})+JSON.stringify({...sessionStorage})"), "{}{}"); await snap(p, "wa-result");
    assert.doesNotMatch(await p.js("return T()"), /aynı anda açık|hepsi başarısız|Kartı kaydet/);
    // The picture is saved with no connection at all, and nothing is left to start again without reopening the site.
    const saved = await p.js("K('Kartı paylaş');const o=URL.createObjectURL;let got,name;URL.createObjectURL=(x)=>{got=x;return o(x)};const c=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){name=this.download};K('Resmi indir');HTMLAnchorElement.prototype.click=c;URL.createObjectURL=o;const i=new Image();i.src=o(got);await i.decode();return [name,got.type,got.size>10000,i.naturalWidth,document.getElementById('sheet').open]");
    assert.deepEqual(saved, ["know-my-boo.png", "image/png", true, 1080, false]);
    await p.js("K('Bitirdim')"); assert.match(await p.js("return T()"), /^Sonuç silindi/); assert.equal(await p.js("return document.querySelectorAll('main button').length"), 0);
    // The internet returns: the result goes first, then the page itself, and Back does not bring it back.
    await net(true); await p.js("await U(()=>T().includes('Ana sayfa açılıyor'))"); assert.doesNotMatch(await p.js("return T()"), /Ece|400/);
    await new Promise((r) => setTimeout(r, 3500)); assert.match(await p.js("return location.pathname+location.hash+T()"), /^\/Sohbetin silindi/); await snap(p, "wa-home");
    await p.js("K('Tamam')"); assert.doesNotMatch(await p.js("return T()"), /Sohbetin silindi/); await p.js("history.back();await W(600)").catch(() => {}); assert.doesNotMatch(await p.js("return document.body.innerText"), /400|Trip şampiyonu/); return p;
  },
  // A Mac with a dock: the browser keeps saying "online" and reports nothing when Wi-Fi goes off. Requests just hang.
  async "WhatsApp on a computer that always looks online, closing note, connection that drops again"() {
    const p = await b.page({ width: 1280, height: 850, dpr: 1 });
    await p.cdp("Page.addScriptToEvaluateOnNewDocument", { source: "Object.defineProperty(navigator,'onLine',{get:()=>true});for(const t of ['online','offline'])addEventListener(t,e=>e.stopImmediatePropagation(),true)" });
    await p.open(base + "/whatsapp"); const net = (on) => p.cdp("Network.emulateNetworkConditions", { offline: !on, latency: 0, downloadThroughput: on ? -1 : 0, uploadThroughput: on ? -1 : 0 });
    await p.js("const d=[...document.querySelectorAll('.devices button')];if(d.length!==3||new Set(d.map(x=>x.className+getComputedStyle(x).boxShadow+getComputedStyle(x).backgroundColor)).size!==1)throw Error('a device looks chosen');K('Bilgisayar');if([...document.querySelectorAll('.guide .tabs button')].map(x=>x.innerText).join()!=='Mac,Windows / Web')throw Error('computer tabs');K('sözleşmeye geç');document.querySelector('main input[type=checkbox]').click();K('Devam et');await W(2500)"); assert.match(await p.js("return T()"), /İnternet açık[\s\S]*Wi-Fi simgesine/); assert.equal(await p.js("return document.querySelectorAll('input[type=file]').length"), 0); await snap(p, "mac-online");
    await net(false); await p.js("await U(()=>document.querySelector('input[type=file]'),7000)"); await snap(p, "mac-offline");
    const f = join(mkdtempSync(join(tmpdir(), "chat-")), "chat.txt"); writeFileSync(f, Array.from({ length: 300 }, (_, i) => `${String((i % 27) + 1).padStart(2, "0")}.03.2026 ${String((i % 14) + 9).padStart(2, "0")}:10 - ${i % 3 ? "Ece" : "Mert"}: tamam`).join("\n"));
    const { root } = await p.cdp("DOM.getDocument"), { nodeId } = await p.cdp("DOM.querySelector", { nodeId: root.nodeId, selector: "input[type=file]" }); await p.cdp("DOM.setFileInputFiles", { nodeId, files: [f] });
    await p.js("await U(()=>T().includes('300 mesaj'))"); assert.match(await p.js("return T()"), /Tek başına: [^]*Birlikte: Konuşup tek bir ortak cevap/); await snap(p, "wa-how");
    await p.js("K('yılını say');await U(()=>document.querySelector('.duo'))"); assert.match(await p.js("return T()"), /ortak karar verin/); await snap(p, "wa-question"); await p.js("document.querySelector('.duo button').click()"); assert.match(await p.js("return T()"), /Cümle içinde geçerse sayılmaz/); await snap(p, "wa-trip");
    await p.js("await U(()=>{const b=document.querySelector('.duo button,.main');if(!document.querySelector('.list .row'))b?.click();return document.querySelector('.list .row')})");
    // The note is there at once, inside the view, and nothing opens over the result.
    const note = await p.js("scrollTo(0,0);const e=document.querySelector('.closing'),b=e.getBoundingClientRect();return [e.innerText,b.top>0&&b.bottom<=innerHeight,document.getElementById('sheet').open]");
    assert.match(note[0], /İşin bitince pencereyi kapat, sonra interneti aç/); assert.deepEqual(note.slice(1), [true, false]); await snap(p, "mac-note");
    assert.match(note[0], /Yıl sonu posterini indirmeyi unutma![^]*Yine bekleriz :\)/);
    await p.js("scrollTo(0,1e6)"); await snap(p, "mac-note-end"); await p.js("K('Tamam')"); assert.equal(await p.js("return document.querySelector('.closing')"), null); assert.match(await p.js("return T()"), /300/);
    await p.js("K('Kartı paylaş');if([...document.querySelectorAll('#sheet .check')].some(x=>/kelime/i.test(x.innerText)&&x.querySelector('input').checked))throw Error('the top word is picked');K('Yılbaşı');K('Paylaş');await U(()=>window.shared?.files?.[0].size>10000)");
    // No event tells the page that the internet is back, so the next try has to notice.
    await net(true); await p.js("await U(()=>T().includes('Ana sayfa açılıyor'),4000)"); assert.doesNotMatch(await p.js("return T()"), /Ece|300/);
    // The connection drops again at once: the page waits instead of giving up, and opens home when it is really back.
    await net(false); await new Promise((r) => setTimeout(r, 4000)); assert.match(await p.js("return location.pathname+T()"), /^\/whatsapp[^]*Ana sayfayı aç/); await net(true); await new Promise((r) => setTimeout(r, 4500)); assert.match(await p.js("return T()"), /^Sohbetin silindi/); return p;
  },
  async "WhatsApp when the connection dies silently and requests hang"() {
    const p = await b.page(); await p.cdp("Page.addScriptToEvaluateOnNewDocument", { source: "Object.defineProperty(navigator,'onLine',{get:()=>true})" }); await p.open(base + "/whatsapp"); await p.js("await W(600)");
    await p.cdp("Fetch.enable", { patterns: [{ urlPattern: "*/ping.css*" }] }); assert.equal(await (await fetch(base + "/ping.css")).headers.get("cache-control"), "no-store"); assert.equal(await (await fetch(base + "/whatsapp")).headers.get("cache-control"), "no-cache");
    await p.js("document.querySelector('.devices button')?.click();K('sözleşmeye geç');document.querySelector('main input[type=checkbox]').click();K('Devam et');await W(1500)"); assert.equal(await p.js("return document.querySelectorAll('input[type=file]').length"), 0); await p.js("await U(()=>document.querySelector('input[type=file]'),6000)");
    await p.cdp("Fetch.disable"); await p.js("await U(()=>T().includes('İnternet açık')&&!document.querySelector('input[type=file]'),6000)"); return p;
  },
  async "English: menu, game, result, agreement, sample chat, privacy page"() {
    const p = await b.page({ width: 320, height: 700 }); await p.open(base); await p.js("document.getElementById('lang').click()"); await snap(p, "lang-menu"); await p.js("K('English')"); assert.match(await p.js("return T()"), /How alike are we/); assert.equal(await p.js("return document.querySelector('#home span').innerText+document.title"), "Know My BOO!Know My BOO! Couples quiz"); await snap(p, "en-home");
    // Nothing in English may still show Turkish-only letters or miss a translation.
    const clean = async (at) => { const t = await p.js("return T()"); assert.doesNotMatch(t, /[ğışĞİŞ¿¡]|undefined/, at); assert.ok(await p.js("return document.documentElement.scrollWidth<=innerWidth"), `${at} overflows`); };
    await clean("home"); await p.open(base); assert.equal(await p.js("return document.documentElement.lang"), "en");
    for (const m of ["Daily Life", "Future and Money", "2026 Report Card"]) {
      await p.open(base); await p.js(`K('${m}')`); await clean(m); await p.js("K('Take turns')"); await p.js("['Ann','Bob'].forEach((v,k)=>{const i=document.querySelectorAll('main input[type=text]')[k];i.value=v;i.dispatchEvent(new Event('input'))});K('Start')"); await clean(m + " question"); await snap(p, "en-question");
    }
    await p.js("let n=0;while(!T().includes('Pass the phone')){document.querySelectorAll('.opt')[n++%2].click();await W(n%2?760:260)}K('I have the phone');n=0;while(!T().includes(\"Time capsule\")){document.querySelectorAll('.opt')[n++%3%2].click();await W(n%2?760:260)}await W(1100)"); await clean("result"); assert.match(await p.js("return T()"), /\d+%/); await snap(p, "en-result");
    await p.open(base + "/whatsapp"); await clean("chat"); for (const d of ["Phone", "Tablet", "Computer"]) { await p.js(`K('${d}')`); for (let i = await p.js("return document.querySelectorAll('.guide .tabs button').length"); i--;) { await p.js(`document.querySelectorAll('.guide .tabs button')[${i}].click()`); await clean(d); assert.equal(await p.js("return document.querySelectorAll('.how li').length"), 4); } await snap(p, `en-get-${d}`); if (d !== "Computer") await p.js("K('Change device')"); } await p.js("K('go to the agreement')"); await clean("agreement"); assert.match(await p.js("return T()"), /Your messages never reach us/); await snap(p, "en-agreement");
    await p.open(base + "/whatsapp"); await p.js("K('Try a sample chat');await U(()=>T().includes('messages found'))"); await clean("names"); await p.js("K('Count 2026');await U(()=>{const b=document.querySelector('.duo button,.main');if(!document.querySelector('.list .row'))b?.click();return document.querySelector('.list .row')})"); await clean("chat result"); await snap(p, "en-chat-result");
    await p.open(base); assert.equal(await p.js("return document.querySelector('footer a').getAttribute('href')"), "/privacy"); await p.open(base + "/privacy"); await snap(p, "privacy");
    const [en, tr] = [await p.js("return [...document.querySelectorAll('main h2,main li')].length+' '+document.documentElement.lang+' '+document.body.innerText"), await (await p.open(base + "/gizlilik"), p.js("return [...document.querySelectorAll('main h2,main li')].length"))];
    assert.equal(parseInt(en), tr, "both privacy pages must have the same points"); assert.match(en, /^\d+ en [\s\S]*Privacy and use/); assert.doesNotMatch(en, /__|undefined/); return p;
  },
  async "nine more languages: every screen translated, fits 320 px, right-to-left, offline switch"() {
    const pages = await Promise.all(["zh", "hi", "ar", "fr", "bn", "pt", "ru", "ur", "id"].map(async (id) => {
      const d = (await import(`../public/i18n/${id}.js`)).default, p = await b.page({ lang: id, width: 320, height: 700 }), k = (en) => `K(${JSON.stringify(d[en])});`;
      const clean = async (at) => {
        const [left, over, texts] = await p.js("const w=document.createTreeWalker(document.querySelector('#app'),4),t=[];while(w.nextNode())t.push(w.currentNode.data);return [document.documentElement.dir,document.documentElement.scrollWidth>innerWidth||[...document.querySelectorAll('main *')].some(e=>{const r=e.getBoundingClientRect();return !e.closest('svg,.venn,.sr')&&r.width&&(r.left<-1||r.right>innerWidth+1)}),t]");
        assert.equal(left, ["ar", "ur"].includes(id) ? "rtl" : "ltr"); assert.ok(!over, `${id} ${at} overflows`);
        for (const t of texts.filter((x) => x !== "Know My BOO!")) { assert.ok(!(Object.hasOwn(d, t) && d[t] !== t), `${id} ${at}: not translated: ${t}`); assert.doesNotMatch(t, /undefined|\{\w\}|[ğış]/, `${id} ${at}: ${t}`); if (!["fr", "pt", "id"].includes(id)) assert.doesNotMatch(t, /[a-z]{3,} [a-z]{2,} [a-z]{2,}/i, `${id} ${at}: ${t}`); }
      };
      await p.open(base); await clean("home"); await snap(p, `${id}-home`); await p.js("document.getElementById('lang').click()"); assert.equal(await p.js("return document.querySelectorAll('.langs button').length"), 12); await snap(p, `${id}-menu`); await p.js("document.getElementById('sheet').close()");
      for (const m of ["Report Card 2026", "2026 Report Card", "Daily Life", "Future and Money"].filter((x) => d[x])) {
        await p.open(base); await p.js(k(m)); await clean(m); await p.js("const g=document.querySelector('.check input');if(!g.checked)g.click();" + k("Take turns on one phone") + "['Ann','Bob'].forEach((v,i)=>{const e=document.querySelectorAll('main input[type=text]')[i];e.value=v;e.dispatchEvent(new Event('input'))});" + k("Start")); await clean(m + " question");
      }
      await snap(p, `${id}-question`);
      const turn = `let n=0;while(document.querySelector('.opt')){document.querySelectorAll('.opt')[n++%2].click();await W(n%2?760:260)}`;
      await p.js(turn); await clean("pass"); await p.js(k("I have the phone, start") + turn.replace("n++%2", "n++%3%2") + "await W(1100)"); await clean("result"); assert.match(await p.js("return T()"), /\u2066\d+ \/ \d+\u2069/); await snap(p, `${id}-result`);
      if (process.env.SHOTS) { await p.js(k("Share the card") + "document.querySelector('#sheet .stack button:not(.main)').click();await U(()=>window.shared)"); writeFileSync(join(process.env.SHOTS, `${id}-card.png`), Buffer.from(await p.js("return new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result.split(',')[1]);f.readAsDataURL(shared.files[0])})"), "base64")); }
      await p.open(base + "/whatsapp"); await clean("chat"); await snap(p, `${id}-wa`); for (const x of ["Tablet", "Computer", "Phone"]) { await p.js(k(x)); for (let i = await p.js("return document.querySelectorAll('.guide .tabs button').length"); i--;) { await p.js(`document.querySelectorAll('.guide .tabs button')[${i}].click()`); await clean("get " + x); } if (x !== "Phone") await p.js(k("Change device")); } await snap(p, `${id}-get`); await p.js(k("I have my file, go to the agreement")); await clean("agreement"); await p.js("document.querySelector('main input[type=checkbox]').click();" + k("Continue")); await clean("internet"); await snap(p, `${id}-net`);
      await p.open(base + "/whatsapp"); await p.js(k("Try a sample chat") + "await U(()=>document.querySelectorAll('main input[type=text]').length===2)"); await clean("names"); await p.js("document.querySelector('main .main').click();await U(()=>{const b=document.querySelector('.duo button,.main');if(!document.querySelector('.list .row'))b?.click();return document.querySelector('.list .row')})"); await clean("chat result"); await snap(p, `${id}-wa-result`);
      return p;
    }));
    const p = pages[0]; await p.open(base + "/whatsapp"); await p.cdp("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
    await p.js("document.getElementById('lang').click();K('Русский');await U(()=>document.getElementById('toast').innerText)"); assert.equal(await p.js("return document.documentElement.lang"), "zh");
    p.errors.push(...pages.slice(1).flatMap((x) => x.errors)); return p;
  },
  async "Spanish, music, privacy page, narrow and wide screens"() {
    const p = await b.page({ lang: "es", width: 320, height: 640 }); await p.open(base); assert.match(await p.js("return T()"), /iguales somos/);
    for (const [path, w] of [["/", 320], ["/whatsapp", 320], ["/gizlilik", 320], ["/privacy", 320]]) { await p.open(base + path); assert.ok(await p.js("return document.documentElement.scrollWidth<=innerWidth"), `${path} overflows at ${w}`); }
    await p.open(base); await p.js("document.getElementById('music').click();K('Lofi');"); assert.equal(await p.js("return document.getElementById('music').className"), "tool on");
    const d = await b.page({ width: 1280, height: 850, dpr: 1 }); await d.open(base); await snap(d, "desktop"); await d.open(base + "/gizlilik"); await snap(d, "legal"); assert.doesNotMatch(await d.js("return document.body.innerText"), /__|undefined/); p.errors.push(...d.errors); return p;
  },
};
let bad = 0;
await Promise.all(Object.entries(tests).filter(([name]) => name.includes(process.argv[3] ?? "")).map(async ([name, run]) => { try { const p = await run(); assert.deepEqual(p.errors, []); console.log("ok  ", name); } catch (e) { bad++; console.log("FAIL", name, "\n    ", String(e.message).slice(0, 700)); } }));
b.close(); dev?.kill(); process.exit(bad ? 1 : 0);
