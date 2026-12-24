// Voiced sketches. Ece is the red circle, Mert the blue one. Every line is cut from a recorded take:
// [speaker, [take, from, to], subtitle, gap before the line, {moods}]
const SHOTS=["rehber-1","rehber-2","rehber-3","rehber-4","12-sozlesme","13-interneti-kapat","14-dosyayi-sec","15-kanit","16-silindi","9-whatsapp-tahmin","10-whatsapp-karne","8-whatsapp-kanit"];
const rnd=i=>{const x=Math.sin(i*127.1+3.7)*43758.5453;return x-Math.floor(x)};
const SVG=(inner,extra="")=>`<svg style="position:absolute;left:0;top:0;${extra}" width="1080" height="1920" viewBox="0 0 1080 1920">${inner}</svg>`;
const snow=(t,n=46)=>SVG(Array.from({length:n},(_,i)=>{const s=5+rnd(i)*9,y=(rnd(i+90)*1980+t*(70+s*14))%1980-30,x=rnd(i+40)*1080+Math.sin(t*1.1+i)*26;return`<circle cx="${x}" cy="${y}" r="${s}" fill="#fff" opacity="${.35+rnd(i+7)*.5}"/>`}).join(""));
const lights=t=>SVG(`<path d="M-20 70Q270 200 540 90T1100 80" fill="none" stroke="#0c0719" stroke-width="7"/>`+Array.from({length:12},(_,i)=>{const x=30+i*93,u=x/1080,y=78+(u<.5?64*Math.sin(u*2*Math.PI):-22*Math.sin((u-.5)*2*Math.PI))+16,c=[R,"#ffd84d","#8df0bd","#7fa0ff"][i%4],on=.55+.45*Math.sin(t*3+i*1.7);return`<circle cx="${x}" cy="${y+16}" r="34" fill="${c}" opacity="${.22*on}"/><circle cx="${x}" cy="${y+16}" r="15" fill="${c}" opacity="${.5+.5*on}"/>`}).join(""));
const tree=(x,y,s,t)=>SVG(`<g transform="translate(${x} ${y}) scale(${s})"><rect x="-22" y="0" width="44" height="70" rx="8" fill="#7a4a2b"/>${[[0,190],[-105,155],[-200,115]].map(([dy,w])=>`<path d="M0 ${dy-150}L${w} ${dy+8}Q0 ${dy+34} ${-w} ${dy+8}Z" fill="#1f7a55" stroke="#176345" stroke-width="5" stroke-linejoin="round"/>`).join("")}<path d="M0 -392l13 28 31 4-22 21 5 31-27-15-27 15 5-31-22-21 31-4z" fill="#ffd84d"/>${Array.from({length:9},(_,i)=>`<circle cx="${(rnd(i+3)-.5)*(90+i*24)}" cy="${-285+i*32}" r="11" fill="${[R,"#ffd84d","#fff",B][i%4]}" opacity="${.65+.35*Math.sin(t*4+i*2)}"/>`).join("")}</g>`);
const burst=(t,a,x,y,c,r=330)=>{const u=(t-a)/1.5;if(u<0||u>1)return"";const e=1-(1-u)**3;return Array.from({length:22},(_,i)=>{const q=i/22*2*Math.PI,l=r*(.72+.28*rnd(i));return`<line x1="${x+Math.cos(q)*l*e*.72}" y1="${y+Math.sin(q)*l*e*.72+70*u*u}" x2="${x+Math.cos(q)*l*e}" y2="${y+Math.sin(q)*l*e+90*u*u}" stroke="${c}" stroke-width="11" stroke-linecap="round" opacity="${1-u*u}"/>`}).join("")};

// mood: neutral smug angry shock happy cold shy
function face(x,y,r,c,mood,mouth,t,look,seed,hat){
  const blink=((t+seed*1.7)%3.4)<.13&&mood!=="happy"?.08:1,ink=c===R?"#3a0b08":"#fff",W=r*.21,up=mood==="shock"?1.28:1,ex=r*.36,ey=-r*.14,m=Math.min(1,mouth);
  const bob=Math.sin(t*2.1+seed)*7-m*16,sq=1+m*.035;
  const eye=s=>{const cx=s*ex+look*r*.07;
    if(mood==="happy")return`<path d="M${cx-W*.8} ${ey+W*.3}Q${cx} ${ey-W*1.1} ${cx+W*.8} ${ey+W*.3}" fill="none" stroke="${ink}" stroke-width="${r*.075}" stroke-linecap="round"/>`;
    const lid=mood==="smug"||mood==="cold"?.55:1;
    return`<ellipse cx="${cx}" cy="${ey}" rx="${W*.92*up}" ry="${W*1.12*up*blink}" fill="#fff"/><g clip-path="none"><ellipse cx="${cx+look*W*.36}" cy="${ey+(mood==="shy"?W*.3:0)}" rx="${W*.46}" ry="${W*.52*blink}" fill="#1a1030"/></g>${lid<1&&blink===1?`<path d="M${cx-W*1.1} ${ey-W*1.3}h${W*2.2}v${W*1.12}h${-W*2.2}z" fill="${c}"/><path d="M${cx-W*.95} ${ey-W*.18}h${W*1.9}" stroke="${ink}" stroke-width="${r*.045}" stroke-linecap="round"/>`:""}`};
  const brow=s=>{const cx=s*ex+look*r*.07,k0={angry:.42,cold:.18,shy:-.4,shock:-.1,smug:s*look>0?-.3:.05}[mood];if(k0===undefined)return"";const by=ey-W*(mood==="shock"?2.1:1.72),d=k0*W*1.5;return`<path d="M${cx-W} ${by+(s<0?-d:d)*.6}L${cx+W} ${by+(s<0?d:-d)*.6}" stroke="${ink}" stroke-width="${r*.07}" stroke-linecap="round"/>`};
  const my=r*.36,mx=look*r*.07,w=r*(.2+.05*m),o=r*.27*m;
  const rest={happy:`Q${mx} ${my+r*.24}`,smug:`Q${mx+r*.1*look} ${my+r*.15}`,neutral:`Q${mx} ${my+r*.09}`,cold:`Q${mx} ${my-r*.01}`,angry:`Q${mx} ${my-r*.13}`,shy:`Q${mx} ${my-r*.07}`,shock:`Q${mx} ${my}`}[mood];
  const lips=m>.09?`<ellipse cx="${mx}" cy="${my+o*.25}" rx="${w}" ry="${o*.62+r*.03}" fill="#4a0d18"/><ellipse cx="${mx}" cy="${my+o*.62}" rx="${w*.62}" ry="${o*.24}" fill="#ff8a8a"/>`:mood==="shock"?`<ellipse cx="${mx}" cy="${my+r*.03}" rx="${r*.09}" ry="${r*.12}" fill="#4a0d18"/>`:`<path d="M${mx-w} ${my}${rest} ${mx+w} ${my}" fill="none" stroke="${ink}" stroke-width="${r*.07}" stroke-linecap="round"/>`;
  const cheek=mood==="happy"||mood==="shy"?[-1,1].map(s=>`<circle cx="${s*r*.62}" cy="${r*.17}" r="${r*.12}" fill="#ff9db0" opacity=".65"/>`).join(""):"";
  const cap=hat?`<g transform="translate(${r*.02} ${-r*.83}) rotate(${hat*13}) scale(${hat} 1)"><path d="M${-r*.56} 0Q${-r*.2} ${-r*.78} ${r*.62} ${-r*.5}Q${r*.4} ${-r*.36} ${r*.56} 0Z" fill="#d92338"/><rect x="${-r*.65}" y="${-r*.1}" width="${r*1.3}" height="${r*.24}" rx="${r*.12}" fill="#fff"/><circle cx="${r*.64}" cy="${-r*.48}" r="${r*.14}" fill="#fff"/></g>`:"";
  return SVG(`<ellipse cx="${x}" cy="${y+r+26}" rx="${r*.8}" ry="17" fill="#000" opacity=".16"/><g transform="translate(${x} ${y+bob}) scale(${2-sq} ${sq})"><circle r="${r}" fill="${c}"/>${cheek}${eye(-1)}${eye(1)}${brow(-1)}${brow(1)}${lips}${cap}</g>`);
}
const say=(who,text,o,y=520)=>{const e=who==="E",j=who==="J",n=text.length,fs=n>48?62:n>26?74:n>12?92:124,x=e?250:830;return`<div style="position:absolute;left:60px;width:960px;bottom:${1920-y-330}px;display:flex;justify-content:${j?"center":e?"flex-start":"flex-end"};transform-origin:${e?25:75}% 100%;transform:scale(${.7+.3*o});opacity:${Math.min(1,o*2)}"><div style="position:relative;max-width:890px;background:#fff;color:#1a1030;border-radius:54px;padding:34px 48px 40px;font-size:${fs}px;font-weight:850;line-height:1.1;letter-spacing:-.03em;text-wrap:balance">${text}<svg style="position:absolute;${j?"top:-38px;left:calc(50% - 30px);transform:scaleY(-1)":e?"bottom:-38px;left:120px":"bottom:-38px;right:120px"}" width="60" height="42"><path d="M4 0h52L${e?10:50} 40z" fill="#fff"/></svg></div></div>`};
const chip=(y,text,bg="#fff",fg="#1a1030",o=1,fs=44)=>`<div style="position:absolute;left:0;width:1080px;top:${y}px;text-align:center;opacity:${o};transform:scale(${.8+.2*o})"><span style="display:inline-block;background:${bg};color:${fg};border-radius:99px;padding:18px 38px;font-size:${fs}px;font-weight:850;letter-spacing:-.02em">${text}</span></div>`;
const HOOK=(text,o)=>`<div class="t c" style="top:215px;font-size:88px;color:#fff;opacity:${o}">${text}</div>`;
const NIGHT="linear-gradient(#1a1030,#33225c 62%,#4b3180 62.2%,#3b2668)";

const SK={
"9-tamam":{track:"lofi",hook:"Sevgilin “tamam.” yazarsa",bg:NIGHT,pre:.15,script:[
  ["E",["tamam-ece",0,1.446],"Ben hiç trip atmıyorum.",0,{E:"smug",M:"neutral"}],
  ["M",["tamam-mert",0,2.207],"Dün gece bana “tamam.” yazdın.",.15,{M:"smug"}],
  ["E",["tamam-ece",2.657,4.218],"Tamam, tamam demek.",.12,{E:"neutral"}],
  ["M",["tamam-mert",3.645,5.184],"Sonuna nokta koymuşsun.",.15,{}],
  ["E",["tamam-ece",4.929,6.204],"Noktalama kuralı o!",.1,{E:"angry"}],
  ["M",["tamam-mert",6.442,8.797],"Bu yıl kaç kere yazmışsın, saydıralım mı?",.15,{}],
  ["E",["tamam-ece",6.84,8.755],"Saydıralım. Hiç korkum yok.",.12,{E:"smug"}],
  ["M",["tamam-mert",9.892,11.44],"Bin altmış dört!",1.5,{M:"happy",E:"shock"}],
  ["E",["tamam-ece",9.496,10.657],"Bu telefon bozuk.",.35,{E:"cold"}],
  ["E",["tamam-ece",11.312,13.9],"",.45,{}]],
  cta:["Kim daha çok trip atmış?","Mesajlar telefonunuzdan çıkmaz."],
  cues:s=>[[s[1],"pop"],[s[3]+.5,"ding"],...Array.from({length:12},(_,i)=>[s[7]-1.35+i*.11,"tick"]),[s[7],"hit"]],
  draw(t,s){
    const count=t>s[7]-1.4,n=Math.round(1064*k(t,s[7]-1.35,1.35)),z=k(t,s[3]+.35,.4);
    if(count)return chip(1545,"Örnek sohbet","#ffffff26","#fff",1,34)+`<div class="t c" style="top:215px;color:#fff;font-size:52px">Bu yıl yazılan “tamam.”</div><div class="t c" style="top:285px;color:#ffd84d;font-size:250px;font-variant-numeric:tabular-nums;transform:scale(${t>s[7]?1+.09*Math.exp(-(t-s[7])*5)*Math.cos((t-s[7])*22):1})">${n.toLocaleString("tr")}</div>`;
    if(t>s[1]+.1)return`<div style="position:absolute;left:300px;top:225px;width:480px;transform:scale(${pop(t,s[1]+.1)*(1+.18*z)})"><div style="background:#8df0bd;border-radius:46px 46px 12px 46px;padding:30px 46px;font-size:104px;font-weight:800;letter-spacing:-.03em;text-align:center">tamam<span style="position:relative;display:inline-block;color:${z>.3?R:"inherit"};transform:scale(${1+z*.9});transform-origin:50% 78%">.</span><div style="font-size:30px;font-weight:650;opacity:.6;text-align:right;letter-spacing:0">02:14</div></div></div>`;
    return HOOK("Sevgilin “tamam.” yazarsa",1);
  }},
"10-gece-yarisi":{track:"dream",bg:NIGHT,pre:.15,script:[
  ["M",["gece-mert",0,2.374],"Yeni yıla iki dakika kaldı, hazır mısın?",0,{M:"neutral",E:"neutral"}],
  ["E",["gece-ece",0,1.432],"Beş dakikaya hazırım!",.15,{}],
  ["M",["gece-mert",3.726,5.489],"Bunu saat dokuzda da söyledin.",.12,{M:"cold"}],
  ["E",["gece-ece",3.017,4.557],"O başka beş dakikaydı.",.25,{E:"shy"}],
  ["M",["gece-mert",6.783,9.641],"Bu yıl en çok kim bekletti? Aynı anda söylüyoruz.",.15,{M:"smug",E:"smug"}],
  ["M",["gece-mert",10.395,10.983],"Sen!",.45,{M:"shock",E:"shock"}],
  ["E",["gece-ece",5.38,5.944],"Sen!","same",{}],
  ["M",["gece-mert",12.18,14.038],"",.55,{M:"happy",E:"happy"}],
  ["E",["gece-ece",6.838,8.12],"Mutlu yıllar aşkım!",.35,{}],
  ["M",["gece-mert",14.949,16.066],"Karnemiz kaç gelmiş?",.7,{M:"neutral"}],
  ["E",["gece-ece",9.04,10.242],"Yüzde kırk.",.3,{E:"shy"}],
  ["M",["gece-mert",17.021,18.56],"Seneye çalışırız.",.35,{M:"happy",E:"happy"}],
  ["E",["gece-ece",11.024,12.6],"",.4,{}]],
  cta:["Siz bu yıl yüzde kaçsınız?","2026 karneniz 10 soruda hazır."],
  enter:s=>s[3]-.35,
  cues:s=>[[s[3]-.3,"pop"],[s[5],"hit"],[s[7]+.05,"tick"],[s[7]+.7,"tick"],[s[7]+1.35,"tick"],[s[8]-.3,"boom"],[s[8]+.35,"boom"],[s[8]+1,"boom"],[s[10],"ding"]],
  draw(t,s,end){
    if(t>s[10]-.1)return snow(t)+`<div class="t c" style="top:215px;color:#fff;font-size:54px">2026 Karnesi</div><div class="t c" style="top:285px;color:#ffd84d;font-size:250px">%${Math.round(40*k(t,s[10]-.1,.7))}</div>`;
    if(t>s[8]-.35)return SVG([[-.3,300,420,"#ffd84d"],[.05,800,340,R],[.35,540,620,"#8df0bd"],[.8,250,300,"#ffc3d3"],[1,840,560,"#7fa0ff"],[1.6,520,330,"#ffd84d"],[2,280,560,R]].map(([a,x,y,c])=>burst(t,s[8]+a,x,y,c)).join(""))+`<div class="t c" style="top:235px;color:#fff;font-size:190px;transform:scale(${pop(t,s[8]-.25)})">2027</div>`;
    if(t>s[7]){const u=(t-s[7])/.62,n=Math.max(1,3-Math.floor(u));return snow(t)+`<div class="t c" style="top:330px;color:#ffd84d;font-size:560px;transform:scale(${1.15-.25*(u%1)})">${n}</div>`}
    const nine=t>s[2]+.2&&t<s[3]-.3;
    return snow(t)+(t>s[4]?HOOK("Bu yıl en çok kim bekletti?",1):`<div class="t c" style="top:225px;font-size:210px;color:${nine?R:"#ffd84d"};font-variant-numeric:tabular-nums">${nine?"21:00":"23:58"}</div>`);
  },
  over:(t,s)=>t<s[3]-.35?`<div style="position:absolute;left:70px;top:905px;width:400px;height:560px;border-radius:26px 26px 0 0;background:#7a4a2b;box-shadow:inset 0 0 0 16px #5f371e"><span style="position:absolute;right:46px;top:290px;width:40px;height:40px;border-radius:50%;background:#ffd84d"></span></div>`:""},
"11-2027-kararlari":{track:"acoustic",bg:"linear-gradient(#17405e,#2c6a8f 62%,#e9f4fb 62.2%,#cfe6f4)",pre:.15,script:[
  ["E",["karar-ece",0,3.57],"2027 kararım belli: Artık trip atmıyorum.",0,{E:"smug",M:"neutral"}],
  ["M",["karar-mert",0,2.537],"Ben de artık mesajlara geç cevap vermiyorum.",.15,{M:"smug"}],
  ["E",["karar-ece",4.757,6.225],"Mesajıma neden bakmadın?",1.25,{E:"angry",M:"neutral"}],
  ["M",["karar-mert",3.958,5.223],"Yanında oturuyorum.",.25,{M:"shock"}],
  ["E",["karar-ece",7.363,7.856],"Tamam.",.5,{E:"cold"}],
  ["M",["karar-mert",6.644,7.95],"Dört dakika dayandı.",.75,{M:"shy"}],
  ["E",["karar-ece",8.777,12.09],"",.5,{}]],
  cta:["Önce 2026 karnenizi çıkarın.","Sözü sonra verin."],
  cues:s=>[[s[0]+2,"ding"],[s[1]+1.4,"ding"],[s[2]-.95,"hit"],[s[4]+.1,"hit"]],
  draw(t,s){
    const row=(y,text,at,cut)=>`<div style="position:relative;display:flex;align-items:center;gap:24px;font-size:56px;font-weight:800;margin-top:22px;opacity:${k(t,at)}"><svg width="54" height="54" viewBox="0 0 54 54"><circle cx="27" cy="27" r="27" fill="${t>cut?R:"#0f9a5f"}"/><path d="${t>cut?"M17 17l20 20M37 17L17 37":"M15 28l9 9 16-18"}" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg><span style="position:relative">${text}<i style="position:absolute;left:0;top:54%;height:9px;border-radius:9px;background:${R};width:${100*k(t,cut,.35)}%"></i></span></div>`;
    const flip=t>s[2]-1&&t<s[2]-.05;
    return snow(t)+(flip?`<div class="t c" style="top:235px;font-size:66px;color:#fff">1 Ocak 2027</div><div class="t c" style="top:310px;font-size:270px;color:#ffd84d;font-variant-numeric:tabular-nums;transform:scale(${pop(t,s[2]-1)})">00:04</div>`:`<div style="position:absolute;left:110px;top:205px;width:860px;background:#fff;border-radius:44px;padding:36px 48px 44px"><div style="font-size:44px;font-weight:850;opacity:.6">2027 kararlarımız</div>${row(0,"Trip atmak yok",s[0]+1.9,s[4]+.1)}${row(0,"Geç cevap vermek yok",s[1]+1.2,1e9)}</div>`);
  }},
"12-hediye":{track:"romance",bg:NIGHT,pre:.15,tree:true,script:[
  ["E",["hediye-ece",0,2.876],"Bana yılbaşı hediyesi alma, hiç gerek yok.",0,{E:"happy",M:"neutral"}],
  ["M",["hediye-mert",0,2.25],"Sen alma dedin, ben de almadım.",.9,{M:"happy",E:"neutral"}],
  ["E",["hediye-ece",3.541,4.335],"Almadın mı?",.4,{E:"shock"}],
  ["M",["hediye-mert",3.708,4.518],"Bir şey mi oldu?",.45,{M:"shy",E:"cold"}],
  ["E",["hediye-ece",5.137,6.039],"Yok bir şey.",.35,{E:"cold"}],
  ["M",["hediye-mert",5.689,8.48],"Şaka yaptım, ağacın altına bak!",.9,{M:"shock"}],
  ["E",["hediye-ece",6.591,7.599],"Biliyordum!",.3,{E:"happy",M:"happy"}],
  ["E",["hediye-ece",8.176,11.93],"",.6,{}]],
  cta:["Partnerin ne derdi, tahmin et.","Yanılan bulaşıkları yıkar."],
  cues:s=>[[s[1]-.75,"hit"],[s[4]+.2,"hit"],[s[5]+1.5,"pop"],[s[6],"ding"]],
  draw(t,s){
    const ice=k(t,s[4],.5)*(1-k(t,s[5]+1.4,.4)),g=pop(t,s[5]+1.4),top=t<s[1]-.8?HOOK("“Hediye alma” dedi.",1):t<s[2]-.1?`<div class="t c" style="top:225px;color:#ffd84d;font-size:150px">31 Aralık</div>`:t>s[4]&&t<s[5]?HOOK("O iki kelime.",1):"";
    return`<div style="position:absolute;inset:0;background:#7fc4ff;opacity:${ice*.34}"></div>`+snow(t,46+Math.round(ice*70))+top+(g?SVG(`<g transform="translate(540 1500) scale(${g})"><rect x="-95" y="-120" width="190" height="130" rx="14" fill="#ffd84d"/><rect x="-108" y="-158" width="216" height="52" rx="12" fill="#ffc21f"/><rect x="-19" y="-158" width="38" height="168" fill="${R}"/><path d="M0 -158q-76 -76 -84 -22t84 22q76 -76 84 -22t-84 22" fill="${R}"/></g>`):"");
  }},
"13-nasil-yapilir":{track:"lofi",bg:C.chat,pre:.15,solo:true,script:[
  ["E",["nasil-ece",0,2.52],"WhatsApp karnenizi üç adımda çıkarın.",0,{E:"happy"}],
  ["E",["nasil-ece",3.37,9.107],"Sohbeti açın, üstteki isme dokunun ve sohbeti dışa aktarın.",.25,{E:"neutral"}],
  ["E",["nasil-ece",10.022,14.272],"Medyasız seçin, telefonunuza kaydedin.",.25,{}],
  ["E",["onay-ece",0,4.78],"İkiniz de sözleşmeyi onaylayın. Sonra interneti kapatın ve dosyayı seçin.",.25,{E:"happy"}],
  ["E",["onay-ece",5.24,11.45],"Sohbetiniz ve internet hiç aynı anda açık olmuyor. İnternet açılınca, site her şeyi siliyor.",.25,{E:"neutral"}],
  ["E",["nasil-ece",27.604,29.86],"",.35,{E:"happy"}]],
  cta:["Kim daha çok trip atmış?","Birlikte görün."],
  cues:s=>[1,2,3,4].map(i=>[s[i],"hit"]),
  draw(t,s){
    const pair=(a,b,at,sw)=>[a,b].map((n,i)=>{const o=pop(t,i?sw:at);return`<div style="position:absolute;left:${70+i*480}px;top:470px;width:460px;transform:scale(${o})"><img src="../ekranlar/${n}.png" style="width:100%;border-radius:62px"></div>`}).join("");
    const step=(n,title)=>`<div class="t" style="top:215px;font-size:92px;display:flex;gap:28px;align-items:center"><span style="flex:none;width:130px;height:130px;border-radius:50%;background:#1a1030;color:#fff;display:grid;place-items:center;font-size:84px">${n}</span><span>${title}</span></div>`;
    if(t<s[1])return T(215,104,"WhatsApp karneniz, 3 adımda",1,"c")+PH("10-whatsapp-karne",265,470,550,870,140*k(t,.6,1.6),rise(t));
    if(t<s[2])return step(1,"Sohbeti dışa aktar")+pair("rehber-1","rehber-2",s[1]+.6,s[1]+3.6);
    if(t<s[3])return step(2,"Medyasız kaydet")+pair("rehber-3","rehber-4",s[2]+.5,s[2]+2.3);
    if(t<s[4]){const u=s[3]+2.15,w=s[3]+3.75,at=(n,x)=>PH(n,265,400,550,940,0,`transform:scale(${.94+.06*pop(t,x)})`);return step(3,t<u?"Birlikte onaylayın":t<w?"İnterneti kapatın":"Dosyayı seçin")+(t<u?PH("12-sozlesme",265,400,550,940,60+PACT*k(t,s[3]+.4,1.3),rise(t,s[3])):t<w?at("13-interneti-kapat",u):at("14-dosyayi-sec",w))}
    const u=s[4]+3.35;return t<u?T(215,92,"İkisi hiç aynı anda açık değil",1,"c")+PH("15-kanit",265,470,550,870,0,rise(t,s[4])):T(215,92,"İnternet açılınca silinir",1,"c")+PH("16-silindi",265,470,550,870,0,`transform:scale(${.94+.06*pop(t,u)})`);
  }},
"14-parmak-indir":{track:"lofi",bg:C.duel,pre:.15,solo:true,script:[
  ["E",["parmak-ece",.08,4.12],"",0,{E:"happy"}],
  ["E",["parmak-ece",5.33,9.2],"",.3,{E:"smug"}],
  ["E",["parmak-ece",10.14,13.2],"",.3,{}],
  ["E",["parmak-ece",14.06,17.27],"",.3,{E:"cold"}],
  ["E",["parmak-ece",18.06,20.87],"",.3,{E:"smug"}],
  ["E",["parmak-ece",21.8,24.71],"",.3,{E:"happy"}],
  ["E",["parmak-ece",25.5,28.9],"",.4,{E:"happy"}]],
  cta:["Kim kimi daha iyi tanıyor?","Tahmin turunda belli olur."],
  cues:s=>[[s[1]+3.3,"pop"],[s[2]+2.4,"pop"],[s[3]+2.56,"pop"],[s[4]+2.16,"pop"],[s[5]+2.4,"pop"],[s[6],"ding"]],
  draw(t,s){
    const down=[s[1]+3.3,s[2]+2.4,s[3]+2.56,s[4]+2.16,s[5]+2.4],fold=down.map(a=>k(t,a,.3)),n=down.filter(a=>t>a).length;
    const line=["Parmak indirme: sevgili versiyonu","“Tamam” yazıp aslında tamam değilsen","Evden çıkmadan “yoldayım” dediysen","Yeni bölümü onsuz izlediysen","Hediyesini son güne bıraktıysan","“5 dakikaya hazırım” dediysen","Kaç parmağın kaldı?"],i=s.slice(0,7).filter(a=>t>=a-.1).length-1;
    const ink='stroke="#1a1030" stroke-width="12" stroke-linejoin="round"',fing=(x,h,q)=>{const y=-70-h*(1-q)-70*q;return`<rect x="${x}" y="${y}" width="104" height="${-y+80}" rx="52" fill="#ffcf4a" ${ink}/>`};
    const hand=`<g transform="translate(540 1160) rotate(${2.5*Math.sin(t*2)})"><g transform="translate(200 40) rotate(${42-70*fold[4]}) scale(1 ${1-.35*fold[4]})"><rect x="-50" y="-250" width="104" height="300" rx="52" fill="#ffcf4a" ${ink}/></g>${fing(-222,210,fold[0])}${fing(-114,300,fold[1])}${fing(-6,330,fold[2])}${fing(102,270,fold[3])}<rect x="-224" y="-70" width="432" height="350" rx="120" fill="#ffcf4a" ${ink}/></g>`;
    const on=k(t,Math.max(0,s[Math.max(0,i)]-.1),.2);
    return T(215,i===0||i===6?116:104,line[Math.max(0,i)],on,"c")+SVG(hand)+(i>0&&i<6?chip(580,t>down[i-1]?"İndir!":`${i} / 5`,t>down[i-1]?R:"#fff",t>down[i-1]?"#fff":"#1a1030"):i===6?chip(480,"Az kalan bulaşıkları yıkar","#1a1030","#fff",k(t,s[6]+1.35)):chip(560,"Birer elinizi kaldırın","#fff","#1a1030",k(t,s[0]+2.6)));
  }},
"15-cift-odulleri":{track:"acoustic",bg:"linear-gradient(#5b1028,#8c1c3c 62%,#c98a3a 62.2%,#a86c26)",pre:.15,script:[
  ["E",["odul-ece",.08,2.3],"Çift Ödülleri’ne hoş geldiniz!",0,{E:"happy",M:"happy"}],
  ["M",["odul-mert",.16,3.62],"Yılın en uzun beş dakikası ödülü… Ece!",.25,{M:"smug",E:"neutral"}],
  ["E",["odul-ece",3.5,4.62],"Hazırlanıyordum!",.3,{E:"angry"}],
  ["E",["odul-ece",6.06,8.94],"Yılın “yoldayım” yalanı ödülü… Mert!",.45,{E:"smug",M:"neutral"}],
  ["M",["odul-mert",4.78,5.58],"Yoldaydım.",.3,{M:"shy"}],
  ["E",["odul-ece",9.98,11],"Yataktaydın.",.25,{E:"cold"}],
  ["M",["odul-mert",6.95,8.86],"Ve yılın trip ödülü…",.5,{M:"smug",E:"smug"}],
  ["M",["gece-mert",10.395,10.983],"Sen!",.55,{M:"shock",E:"shock"}],
  ["E",["gece-ece",5.38,5.944],"Sen!","same",{}],
  ["M",["odul-mert",10.14,11.04],"Berabere.",.6,{M:"happy",E:"happy"}],
  ["E",["odul-ece",11.98,13.92],"",.55,{}]],
  cta:["Sizin evde ödüller kime gider?","2026 karneniz 10 soruda hazır."],
  cues:s=>[[s[1]+2.85,"boom"],[s[3]+2.3,"boom"],[s[6]+1.95,"tick"],[s[6]+2.15,"tick"],[s[7],"hit"],[s[9],"ding"]],
  draw(t,s){
    const cup=(y,z)=>SVG(`<g transform="translate(540 ${y}) scale(${z})"><path d="M-70 -90h140v50a70 74 0 0 1-140 0zM-70 -72h-42q0 74 58 78M70 -72h42q0 74 -58 78" fill="#ffd84d" stroke="#8a5a00" stroke-width="9" stroke-linejoin="round"/><path d="M-14 32h28v34h36v26h-100v-26h36z" fill="#ffd84d" stroke="#8a5a00" stroke-width="9" stroke-linejoin="round"/></g>`);
    const beam=SVG([-1,1].map(d=>`<path d="M${540+d*560} 0L${540+d*(120+60*Math.sin(t*1.3))} 1190h${-d*330}z" fill="#fff" opacity=".07"/>`).join(""));
    const show=(name,who,at,c)=>`<div class="t c" style="top:205px;color:#fff;font-size:72px">${name}</div>`+(t>at?`<div class="t c" style="top:375px;color:${c};font-size:150px;transform:scale(${pop(t,at)})">${who}</div>`+burst(t,at,540,450,"#ffd84d",460).replace(/^/,'<svg style="position:absolute;left:0;top:0" width="1080" height="1920">')+"</svg>":cup(470,.9+.05*Math.sin(t*9)));
    return beam+(t<s[1]-.1?`<div class="t c" style="top:215px;color:#fff;font-size:100px">2026 Çift Ödülleri</div>`+cup(490,pop(t,.1)):t<s[3]-.1?show("Yılın en uzun “5 dakika”sı","Ece",s[1]+2.85,"#ff9d90"):t<s[6]-.1?show("Yılın “yoldayım” yalanı","Mert",s[3]+2.3,"#a9b8ff"):show("Yılın tribi",t>s[9]?"Berabere":"?",s[7],"#ffd84d"));
  }},
"17-hep-ben":{track:"lofi",bg:"linear-gradient(#3a0d22,#6b1a35 62%,#a3324a 62.2%,#83243c)",pre:.1,script:[
  ["E",["kavga-ece",.05,1.45],"Hep ben özür diliyorum!",0,{E:"angry",M:"angry"}],
  ["M",["kavga-mert",.05,2],"Hayır, hep ben özür diliyorum!",.02,{}],
  ["E",["kavga-ece",2.6,3.75],"Saydıralım o zaman.",.15,{E:"smug",M:"smug"}],
  ["M",["kavga-mert",3.41,5.45],"Dört yüz doksana sıfır!",1.6,{M:"happy",E:"shock"}],
  ["E",["kavga-ece",4.75,5.6],"Özür dilerim.",.7,{E:"shy",M:"neutral"}],
  ["M",["kavga-mert",6.35,8.1],"Dört yüz doksana bir.",.6,{M:"happy",E:"cold"}],
  ["E",["kavga-ece",6.5,8.2],"",.45,{}]],
  cta:["Sizde en çok kim özür diliyor?","WhatsApp sohbetiniz söylesin."],
  cues:s=>[[s[0],"hit"],[s[1],"hit"],...Array.from({length:12},(_,i)=>[s[3]-1.4+i*.11,"tick"]),[s[3],"boom"],[s[4]+.75,"ding"]],
  draw(t,s){
    if(t<s[2]+1)return HOOK("Her kavganın sonu:",1);
    const n=Math.round(490*k(t,s[3]-1.4,1.35)),one=t>s[4]+.75,row=(y,name,v,c,w,z=1)=>`<div style="position:absolute;left:90px;width:900px;top:${y}px;color:#fff"><div style="display:flex;justify-content:space-between;font-size:60px;font-weight:850"><span>${name}</span><span style="color:#ffd84d;display:inline-block;transform:scale(${z})">${v}</span></div><div style="margin-top:10px;height:56px;border-radius:40px;background:${c};width:${w}px"></div></div>`;
    return`<div class="t c" style="top:200px;color:#fff;font-size:50px;white-space:nowrap">WhatsApp'ta kaç kere “özür dilerim”?</div>`+row(290,"Mert",n,B,56+844*n/490)+row(445,"Ece",one?1:0,R,one?64:56,one?1+.8*Math.exp(-(t-s[4]-.75)*3):1)+chip(1545,"Örnek sohbet","#ffffff26","#fff",1,34);
  }},
"18-trip-mahkemesi":{track:"acoustic",bg:"linear-gradient(#2b1d14,#4a3222 62%,#7a5233 62.2%,#5f3f27)",pre:.1,script:[
  ["J",["kavga-hakim",.05,1.6],"Trip davası başlıyor!",0,{E:"angry",M:"shy",J:"cold"}],
  ["J",["kavga-hakim",1.94,2.9],"Sanık ne yapmış?",.05,{}],
  ["M",["kavga-mert",9.03,10.85],"Geç cevap vermişim, sayın hâkim.",.15,{}],
  ["E",["kavga-ece",9.1,11],"Elli iki dakika, sayın hâkim!",.1,{E:"angry"}],
  ["M",["kavga-mert",11.56,13.65],"O da bin altmış dört kere “tamam” yazdı!",.1,{M:"angry",J:"shock"}],
  ["E",["kavga-ece",11.64,13.5],"İtiraz ediyorum! İyiydim!",.1,{E:"angry",J:"cold"}],
  ["J",["kavga-hakim",3.84,5.45],"Tanık gelsin! WhatsApp!",.2,{E:"shock",M:"shock"}],
  ["J",["kavga-hakim",6.56,8.8],"Karar: İkiniz de suçlusunuz.",2.7,{J:"cold"}],
  ["J",["kavga-hakim",9.66,11.8],"Cezanız, bir saat sarılmak.",.35,{J:"happy",E:"shy",M:"shy"}],
  ["E",["kavga-ece",14.28,14.9],"Kabul.",.3,{E:"happy"}],
  ["M",["kavga-mert",14.62,15.8],"Temyize gitmiyoruz.",.15,{M:"happy"}],
  ["E",["kavga-ece",15.58,17.6],"",.45,{}]],
  cta:["Sizin davanıza da WhatsApp baksın.","Karneniz hazır, karar sizin."],
  cues:s=>[[.05,"boom"],[s[6]+1.95,"ding"],[s[7]-.3,"boom"],[s[7]+.7,"hit"],[s[8]+1.6,"pop"]],
  draw(t,s,end,open,mood){
    if(t>s[6]+1.85&&t<s[7]-.3){const a=s[6]+1.85;return`<div class="t c" style="top:190px;color:#fff;font-size:64px">Tanık: WhatsApp karneniz</div>`+PH("10-whatsapp-karne",240,300,600,640,300+390*k(t,a+.15,1),`transform:scale(${pop(t,a)})`)+chip(1545,"Örnek sohbet","#ffffff26","#fff",1,34)}
    const g=t<.5?t:t>s[7]-.45&&t<s[7]+.4?t-s[7]+.45:9,sw=g<.15?-50*g/.15:g<.4?-50+75*(g-.15)/.25:0;
    const wig=Array.from({length:11},(_,i)=>{const q=Math.PI*(1.02+i*.096);return`<circle cx="${540+Math.cos(q)*138}" cy="${372+Math.sin(q)*138+(i<2||i>8?26:0)}" r="42" fill="#f3efe6" stroke="#d8d0bf" stroke-width="5"/>`}).join("");
    return face(540,390,128,"#7a3f78",mood.J,open.J,t,0,2,0)+SVG(wig+[-1,1].map(q=>[70,130].map(d=>`<circle cx="${540+q*150}" cy="${372+d}" r="34" fill="#f3efe6" stroke="#d8d0bf" stroke-width="5"/>`).join("")).join("")+`<rect x="190" y="520" width="700" height="96" rx="20" fill="#8a5a34"/><rect x="170" y="500" width="740" height="34" rx="14" fill="#a87042"/><g transform="translate(815 492) rotate(${sw})"><rect x="-8" y="-96" width="16" height="100" rx="8" fill="#5f371e"/><rect x="-52" y="-136" width="104" height="52" rx="14" fill="#5f371e"/></g>`)+`<div class="t c" style="top:537px;color:#fff;font-size:52px">Trip Mahkemesi</div>`;
  }},
"19-yil-ozeti":{track:"dream",bg:(t,s)=>t<s[1]-.1?"#ffd84d":t<s[2]-.1?"#d9f26e":t<s[4]-.1?"#ffe0b8":t<s[7]-.1?"#dccfff":"#ffc3d3",dark:true,pre:.1,script:[
  ["E",["kavga-ece",18.26,20.65],"İlişkimizin 2026 özeti!",0,{E:"happy",M:"neutral"}],
  ["M",["kavga-mert",16.55,18.2],"Dört bin altı mesaj!",.5,{M:"happy"}],
  ["M",["kavga-mert",18.99,21.75],"327 gün, günü ben başlatmışım.",.55,{M:"smug",E:"neutral"}],
  ["E",["kavga-ece",21.44,22.35],"Alıştırdın.",.2,{E:"shy",M:"happy"}],
  ["M",["kavga-mert",22.63,24.8],"En uzun sessizlik: üç gün.",.6,{M:"cold",E:"cold"}],
  ["E",["kavga-ece",23.16,23.9],"Haklıydım.",.3,{}],
  ["M",["kavga-mert",25.7,26.75],"Ama ben bozdum.",.4,{M:"shy",E:"shy"}],
  ["M",["kavga-mert",27.58,30.12],"573 kere de romantik olmuşsun.",.6,{M:"smug",E:"shock"}],
  ["E",["kavga-ece",24.72,25.85],"Kimseye söyleme.",.25,{E:"shy",M:"happy"}],
  ["E",["kavga-ece",26.6,28.3],"",.5,{}]],
  cta:["Sizin yılınız kaç mesaj?","WhatsApp karnenizi çıkarın."],
  cues:s=>[[s[1]-.1,"pop"],[s[2]-.1,"pop"],[s[4]-.1,"hit"],[s[6]+.7,"ding"],[s[7]-.1,"pop"]],
  draw(t,s,end){
    const at=[0,s[1]-.1,s[2]-.1,s[4]-.1,s[7]-.1,end],i=at.filter(a=>t>=a).length-1,u=at[Math.min(4,i)];
    const bars=`<div style="position:absolute;left:60px;top:192px;width:960px;display:flex;gap:12px">${[0,1,2,3,4].map(j=>`<span style="flex:1;height:12px;border-radius:9px;background:#1a103030;overflow:hidden"><i style="display:block;height:100%;border-radius:9px;background:#1a1030;width:${100*Math.min(1,Math.max(0,(t-at[j])/(at[j+1]-at[j])))}%"></i></span>`).join("")}</div>`;
    const big=(top,n,sub)=>`<div class="t c" style="top:240px;font-size:56px">${top}</div><div class="t c" style="top:305px;font-size:250px;font-variant-numeric:tabular-nums;transform:scale(${pop(t,u)})">${Math.round(n*k(t,u,.9)).toLocaleString("tr")}</div><div class="t c" style="top:575px;font-size:56px">${sub}</div>`;
    return bars+(i===0?`<div class="t c" style="top:270px;font-size:150px;transform:scale(${pop(t,0)})">Biz, 2026</div><div class="t c" style="top:450px;font-size:58px">WhatsApp'ın anlattığına göre</div>`:i===1?big("Birbirinize yazdığınız",4006,"mesaj"):i===2?big("Mert'in ilk yazdığı",327,"gün"):i===3?big("En uzun sessizlik",3,"gün"):big("Ece'nin romantik anları",573,"kez"))+chip(1545,"Örnek sohbet","#1a103018","#1a1030",i?1:0,34);
  }}
};
let PACT=600;
// Every video ends with the spoken address, so people remember it: small TikTok accounts have no clickable link.
const ADDRESS=["kavga-ece",29.02,30.68];
for(const v of Object.values(SK)){v.script.push(["E",ADDRESS,"",.15,{}]);let at=v.pre;v.at=[];v.script.forEach(([,c,,gap],i)=>{const d=c[2]-c[1]+.12;if(gap==="same")v.at.push(v.at[i-1]);else{at+=gap;v.at.push(at);at+=d}});v.len=at+.9;v.end=v.at.at(-2)}
const sketchInfo=()=>Object.entries(SK).map(([id,v])=>({id,track:v.track,len:v.len,voices:v.script.map((l,i)=>({at:v.at[i],clip:l[1]})),cues:[...v.cues(v.at),[v.end,"hit"],[v.end+.7,"ding"]]}));
function sketchFrame(id,t){
  const v=SK[id],s=v.at,mood={E:"neutral",M:"neutral",J:"cold"},open={E:0,M:0,J:0};let cur=[];
  v.script.forEach(([who,c,text,,m],i)=>{if(t>=s[i]-.12)Object.assign(mood,m);const d=c[2]-c[1]+.12;if(t>=s[i]&&t<s[i]+d){const e=ENV[id]?.[i]??[],q=(t-s[i])*30,a=e[Math.floor(q)]??0,b=e[Math.floor(q)+1]??a;open[who]=Math.max(open[who],a+(b-a)*(q%1))}
    const next=v.script.findIndex((l,j)=>j>i&&s[j]>s[i]),until=Math.min(s[i]+d+.35,next<0?1e9:s[next]);if(text&&t>=s[i]&&t<until)cur.push([who,text,k(t,s[i],.18)])});
  if(t>=v.end){const u=t-v.end;const x=330-125*k(u,.1,.7);f.style.background=C.karne;f.innerHTML=LOGO(230)+face(540-x,780,200,R,"happy",open.E,t,1,0,-1)+face(540+x,780,200,B,"happy",open.M,t,-1,1.3,1)+SVG(`<path transform="translate(540 530) scale(${pop(u,.7)*(1+.07*Math.sin(t*6))})" d="M0 62C-92 -4 -58 -66 -18 -52Q-4 -47 0 -30Q4 -47 18 -52C58 -66 92 -4 0 62Z" fill="#d92338"/>`)+T(1075,96,v.cta[0],k(u,.15),"c")+S(1290,46,v.cta[1],k(u,.4),"c")+`<div class="pill" style="top:1430px;font-size:76px;padding:30px;transform:scale(${pop(u,.8)})">www.knowmyboo.com</div>`;return}
  f.style.background=typeof v.bg==="function"?v.bg(t,s):v.bg;
  if(v.solo){const l=cur.at(-1);f.innerHTML=v.draw(t,s)+face(165,1500,120,R,mood.E,open.E,t,1,0,-1)+(l?`<div style="position:absolute;left:315px;top:1385px;width:640px;background:#fff;border-radius:44px;padding:28px 36px;font-size:46px;font-weight:800;line-height:1.15;letter-spacing:-.02em">${l[1]}</div>`:"");return}
  const en=v.enter?.(s),ex=en?-300+580*k(t,en,.5):285;
  f.innerHTML=lights(t)+(v.tree?tree(540,1390,1.12,t):"")+v.draw(t,s,v.end,open,mood)+(en&&t<en?"":face(ex,1240,205,R,mood.E,open.E,t,1,0,-1))+face(795,1240,205,B,mood.M,open.M,t,-1,1.3,1)+(v.over?.(t,s)??"")+(cur.length>1?cur.map(([w,x,o])=>`<div style="position:absolute;top:0;left:${w==="E"?0:0}px">${say(w,x,o,600)}</div>`).join(""):cur.map(([w,x,o])=>say(w,x,o,600)).join(""));
}
