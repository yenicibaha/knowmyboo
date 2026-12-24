// Draws the three profile pictures (A, B, C) into pr/gorseller. Usage: node pr/source/profile.mjs
import { writeFileSync } from "node:fs"; import { fileURLToPath } from "node:url"; import { launch } from "../../test/browser.mjs";
const D=fileURLToPath(new URL("../gorseller",import.meta.url)), R="#ff4d3a", B="#3d5bff", K="#1a1030", Y="#ffd84d";
const bow=(x,y,s,a)=>`<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path d="M0 0C-26 -52 -96 -62 -96 -6S-34 50 0 0ZM0 0C26 -52 96 -62 96 -6S34 50 0 0Z" fill="#ff9cc0" stroke="${K}" stroke-width="9" stroke-linejoin="round"/><rect x="-19" y="-22" width="38" height="44" rx="16" fill="#ff6fa3" stroke="${K}" stroke-width="9"/></g>`;
// Sulking girl, r=200, head turned away, eyes shut or side glance.
const ece=(x,y,s,tilt,shut,b=true)=>{
  // Big eyes, long curled lashes, a side glance; o = outer side of the eye.
  const eye=(cx,o)=>`<g transform="translate(${cx} 0) scale(${o} 1)"><ellipse rx="66" ry="76" fill="#fff"/><circle cx="${-24*o}" cy="14" r="41" fill="${K}"/><circle cx="${-24*o-13}" cy="-1" r="14" fill="#fff"/><circle cx="${-24*o+13}" cy="31" r="7" fill="#fff"/><path d="M-74 -84H80V-6Q20 -44 -74 -16Z" fill="${R}"/><path d="M-58 -18Q8 -46 68 -4" fill="none" stroke="${K}" stroke-width="17" stroke-linecap="round"/><path d="M66 -5Q98 -8 112 -34M50 -18Q78 -30 84 -62M28 -28Q48 -46 48 -78M2 -31Q14 -50 9 -78" fill="none" stroke="${K}" stroke-width="11" stroke-linecap="round"/></g>`;
  return `<g transform="translate(${x} ${y}) rotate(${tilt}) scale(${s})"><circle r="200" fill="${R}"/><g transform="translate(-12 6)">${eye(-83,-1)}${eye(83,1)}<path d="M-138 -112Q-86 -122 -34 -92M138 -112Q86 -122 34 -92" fill="none" stroke="${K}" stroke-width="14" stroke-linecap="round"/><path d="M-32 124Q-17 102 -3 114Q11 102 26 124Q12 148 -3 148T-32 124Z" fill="#a50f35"/></g>${b?bow(96,-178,1,24):""}</g>`};
const mert=(x,y,s,look=-1)=>{const e=cx=>`<ellipse cx="${cx}" cy="-24" rx="42" ry="50" fill="#fff"/><circle cx="${cx+look*17}" cy="-22" r="24" fill="${K}"/><circle cx="${cx+look*17-8}" cy="-31" r="8" fill="#fff"/>`;
  return `<g transform="translate(${x} ${y}) scale(${s})"><circle r="200" fill="${B}"/>${e(-66)}${e(66)}<path d="M-112 -92L-44 -112M112 -92L44 -112" stroke="#fff" stroke-width="15" stroke-linecap="round"/><path d="M-34 74Q-17 58 0 74T34 74" fill="none" stroke="#fff" stroke-width="15" stroke-linecap="round"/><path d="M146 -112q30 46 0 62q-30 -16 0 -62z" fill="#a9d8ff"/></g>`};
const V={
 A:[Y,mert(752,428,1.16,-1)+ece(398,650,1.42,-6,false,false)+bow(262,398,1.4,-32)],
 B:[Y,`<path d="M806 274 274 806" stroke="${K}" stroke-width="72" stroke-linecap="round"/>`+ece(352,362,1.02,-8,false)+mert(738,738,1.02,-1)],
 C:["#ffc3d3",ece(540,585,1.95,-6,false)],
};
const b=await launch(), p=await b.page({width:1080,height:1080,dpr:1});
await p.open("about:blank");
for(const [k,[bg,s]] of Object.entries(V)){await p.js(`document.body.innerHTML=${JSON.stringify(`<svg style="position:fixed;inset:0" width="1080" height="1080" viewBox="0 0 1080 1080"><rect width="1080" height="1080" fill="${bg}"/>${s}</svg>`)}`);writeFileSync(`${D}/tiktok-profil-${k}.png`,await p.shot());}
process.exit(0);
