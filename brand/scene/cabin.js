import {strokes,rng} from "./paint.js";
const INK="#2A2140";
export const PAINT={red:["#EE4A2E","#CC3520","#93233A","#FF9C7C"],green:["#3E7A66","#2A5A50","#1E3A4A","#74AE93"],cream:["#F7E7C9","#E3C79C","#A98A92","#FFF8E6"],blue:["#4668B8","#32498F","#29305F","#86A6E4"],gold:["#F0B04A","#D08A2E","#8C5347","#FFD98C"]};
export const PAD=24,BODY=148,ARM=74;
/** One cabin. The drawing is in points; its grip is at the top centre. */
export function cabin(w,paint,{riders=[],night=false,seed=1,title=""}={}){
 const [a,b,c,hi]=PAINT[paint],r=rng(seed),W=w+PAD*2,H=ARM+BODY+PAD*2,x=PAD,y=PAD+ARM,cx=W/2,cream=night?"#A98AA6":paint==="cream"?"#FFFDF4":"#F8EBD3",creamS=night?"#75598A":paint==="cream"?"#D9C3A8":"#D7BFA6";
 const n=Math.max(2,Math.round((w-34)/64)),gap=9,ix=x+15,iw=w-30,pw=(iw-gap*(n-1))/n,py=y+40,ph=58;
 const id=paint+w+(night?"n":"");
 const pane=i=>{const px=ix+i*(pw+gap),rd=riders.filter(q=>q[0]===i);return `<g><clipPath id="p${id}${i}"><rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="8"/></clipPath>
 <rect x="${px-3.5}" y="${py-3.5}" width="${pw+7}" height="${ph+7}" rx="11" fill="${cream}"/><path d="M${px-3.5} ${py+ph-6}v2a8 8 0 0 0 8 8h${pw-9}a8 8 0 0 0 8-8v-2z" fill="${creamS}"/>
 <g clip-path="url(#p${id}${i})"><rect x="${px}" y="${py}" width="${pw}" height="${ph}" fill="url(#g${id})"/>
 ${night?"":`<path d="M${px-10} ${py+ph*.72}q${pw*.3} -14 ${pw*.55} -3t${pw*.7} -6v40h-${pw*1.5}z" fill="#EAF0FB" opacity=".55"/>`}
 ${rd.map(q=>person(px+pw*q[2],py+ph,q[1],night)).join("")}
 <rect x="${px}" y="${py+ph*.46}" width="${pw}" height="3.4" fill="${cream}"/><rect x="${px}" y="${py+ph*.46+3.4}" width="${pw}" height="1.6" fill="${INK}" opacity=".35"/>
 <path d="M${px+pw*.12} ${py+ph}L${px+pw*.12+ph*.62} ${py}h${pw*.2}L${px+pw*.32} ${py+ph}z" fill="#fff" opacity="${night?.1:.3}"/><rect x="${px}" y="${py}" width="${pw}" height="9" fill="${INK}" opacity=".2"/></g>
 <rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="8" fill="none" stroke="${INK}" stroke-width="2.6"/></g>`};
 const arm=w>250?`M${cx} ${PAD+6}L${cx-w*.24} ${y+4}M${cx} ${PAD+6}L${cx+w*.24} ${y+4}M${cx-w*.13} ${y-27}H${cx+w*.13}`:`M${cx} ${PAD+6}V${y-30}M${cx} ${y-34}L${cx-w*.2} ${y+4}M${cx} ${y-34}L${cx+w*.2} ${y+4}`;
 const riv=Array.from({length:Math.floor((w-40)/22)},(_,i)=>`<circle cx="${x+22+i*22}" cy="${y+BODY-13}" r="1.7" fill="${INK}" opacity=".4"/>`).join("");
 return {W,H,svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs>
 <linearGradient id="b${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hi}"/><stop offset=".045" stop-color="${a}"/><stop offset=".62" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>
 <linearGradient id="g${id}" x1="0" y1="0" x2="0" y2="1">${night?`<stop offset="0" stop-color="#FFB65C"/><stop offset=".6" stop-color="#FFD98E"/><stop offset="1" stop-color="#FFEFC2"/>`:`<stop offset="0" stop-color="#4C78C9"/><stop offset=".65" stop-color="#8DB6EA"/><stop offset="1" stop-color="#D4E5F8"/>`}</linearGradient>
 <linearGradient id="s${id}" x1="0" y1="0" x2="1" y2=".25"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".14" stop-color="#fff" stop-opacity="0"/><stop offset=".7" stop-color="#4A3FA0" stop-opacity="0"/><stop offset="1" stop-color="#4A3FA0" stop-opacity=".3"/></linearGradient>
 <clipPath id="c${id}"><path d="${body(x,y,w)}"/></clipPath></defs>
 <path d="${arm}" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><path d="${arm}" fill="none" stroke="#6B6F96" stroke-width="5" stroke-linecap="round"/><path d="${arm}" fill="none" stroke="#B9C2E4" stroke-width="1.6" stroke-linecap="round" transform="translate(-1.4 0)"/>
 <rect x="${cx-19}" y="${PAD-5}" width="38" height="15" rx="6" fill="#4A4C73" stroke="${INK}" stroke-width="2.6"/><rect x="${cx-15}" y="${PAD-2.5}" width="22" height="3" rx="1.5" fill="#B9C2E4"/>${[-10,10].map(d=>`<circle cx="${cx+d}" cy="${PAD-4}" r="7" fill="#7F84AE" stroke="${INK}" stroke-width="2.6"/><circle cx="${cx+d}" cy="${PAD-4}" r="2" fill="${INK}"/>`).join("")}
 <path d="M${x+w*.5-26} ${y-7}h52v9h-52z" fill="${c}" stroke="${INK}" stroke-width="2.6"/>
 <path d="${body(x,y,w)}" fill="url(#b${id})"/>${night?`<path d="${body(x,y,w)}" fill="#33246E" opacity=".46"/>`:""}
 <g clip-path="url(#c${id})"><rect x="${x}" y="${y+29}" width="${w}" height="${ph+24}" fill="${cream}"/><rect x="${x}" y="${y+29}" width="${w}" height="2.4" fill="${INK}" opacity=".55"/><rect x="${x}" y="${y+ph+51}" width="${w}" height="2.4" fill="${INK}" opacity=".55"/>
 <rect x="${x}" y="${y+BODY-26}" width="${w}" height="4.5" fill="${cream}" opacity=".9"/><rect x="${x}" y="${y+BODY-9}" width="${w}" height="12" fill="${INK}" opacity=".5"/></g>
 ${Array.from({length:n},(_,i)=>pane(i)).join("")}${riv}
 ${["#FF6259","#FFC130","#33CC4B"].map((f,i)=>`<circle cx="${x+23+i*15}" cy="${y+15.5}" r="5.4" fill="${f}" stroke="${INK}" stroke-width="1.8"/><circle cx="${x+21.4+i*15}" cy="${y+14}" r="1.4" fill="#fff" opacity=".85"/>`).join("")}<text x="${x+w/2+(w<200?16:0)}" y="${y+20}" text-anchor="middle" font-family="-apple-system, SF Pro Text, Helvetica" font-weight="700" font-size="13.5" letter-spacing=".1" fill="${paint==="cream"&&!night?INK:"#fff"}">${title}</text>
 <g clip-path="url(#c${id})"><path d="${body(x,y,w)}" fill="url(#s${id})"/><path d="M${x+14} ${y+2.8}H${x+w-14}" stroke="#fff" stroke-width="3" opacity=".6" stroke-linecap="round"/></g>
 <path d="${body(x,y,w)}" fill="none" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/>
 <path d="M${x+20} ${y+BODY+1}h${w-40}v3.5a6 6 0 0 1-6 6h-${w-52}a6 6 0 0 1-6-6z" fill="#4A4C73" stroke="${INK}" stroke-width="2.6"/></svg>`}}
const body=(x,y,w)=>`M${x+20} ${y}H${x+w-20}Q${x+w-3} ${y} ${x+w-1} ${y+18}L${x+w} ${y+96}Q${x+w-1} ${y+BODY-4} ${x+w-24} ${y+BODY}H${x+24}Q${x+1} ${y+BODY-4} ${x} ${y+96}L${x+1} ${y+18}Q${x+3} ${y} ${x+20} ${y}z`;
export function person(x,y,k,night){const s=night?"#7A3B2E":"#3B4C86";
 if(k==="cat")return `<g transform="translate(${x} ${y})" fill="${night?"#5E2B25":"#2C355F"}"><path d="M-9 2C-10 -9 -8 -14 -6 -16L-7 -25L-2.5 -21.5H2.5L7 -25L6 -16C8 -14 10 -9 9 2z"/><path d="M8 0q9 -4 7 -14" fill="none" stroke="${night?"#5E2B25":"#2C355F"}" stroke-width="3" stroke-linecap="round"/></g>`;
 if(k==="hat")return `<g transform="translate(${x} ${y})" fill="${s}"><path d="M-15 2C-15 -12 -9 -16 0 -16S15 -12 15 2z"/><circle cy="-23" r="8.5"/><path d="M-13 -27h26v3h-26zM-8 -28q0 -10 8 -10t8 10z" fill="#E05A3E"/></g>`;
 if(k==="kid")return `<g transform="translate(${x} ${y})" fill="${s}"><path d="M-10 2C-10 -7 -6 -10 0 -10S10 -7 10 2z"/><circle cy="-16" r="7.2"/><path d="M4 -22q7 -1 8 6l-4 -1z"/></g>`;
 return `<g transform="translate(${x} ${y})" fill="${s}"><path d="M-15 2C-15 -13 -9 -17 0 -17S15 -13 15 2z"/><path d="M-3 -20h6v6h-6z"/><circle cy="-25" r="8.6"/><path d="M-9 -26q-1 -10 9 -10t9.4 9q-5 -4 -9.4 -4t-9 5z" fill="${night?"#5E2B25":"#2C355F"}"/></g>`}
export const FLEET=[["a",196,"red",[[0,"man",.5],[1,"cat",.55]],"Notes"],["b",326,"cream",[[1,"hat",.45],[3,"man",.6]],"Browser"],["c",164,"blue",[[1,"kid",.45]],"Music"],["d",262,"green",[[0,"man",.55],[2,"kid",.5]],"Mail"],["e",412,"red",[[1,"man",.4],[2,"kid",.55],[4,"hat",.5]],"Code"],["f",228,"gold",[[1,"cat",.5],[2,"man",.5]],"Calendar"]];
export async function draw(f,night,S=3){const c=cabin(f[1],f[2],{riders:f[3],night,title:f[4]});const im=new Image();im.src="data:image/svg+xml,"+encodeURIComponent(c.svg);await im.decode();const k=document.createElement("canvas");k.width=c.W*S;k.height=c.H*S;k.getContext("2d").drawImage(im,0,0,k.width,k.height);return strokes(k,3.2)}

/** A pylon with a crossarm. Its cable seat is at (150, 40) in a 300 by 900 drawing. */
export async function pylon(S=2){const L=[];for(let i=0;i<9;i++){const y0=70+i*92,y1=y0+92,h0=11+i*4.4,h1=11+(i+1)*4.4;L.push(`<path d="M${150-h0} ${y0}L${150+h1} ${y1}M${150+h0} ${y0}L${150-h1} ${y1}M${150-h1} ${y1}H${150+h1}" stroke="${INK}" stroke-width="7"/><path d="M${150-h0} ${y0}L${150+h1} ${y1}M${150+h0} ${y0}L${150-h1} ${y1}M${150-h1} ${y1}H${150+h1}" stroke="#7C83B4" stroke-width="3"/>`)}
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 900" width="300" height="900" fill="none" stroke-linecap="round">${L.join("")}
 <path d="M139 66L98 900M161 66L202 900" stroke="${INK}" stroke-width="13"/><path d="M139 66L98 900" stroke="#B4BCE0" stroke-width="7"/><path d="M161 66L202 900" stroke="#6A6FA0" stroke-width="7"/>
 <path d="M70 58H230L206 78H94z" fill="#7C83B4" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M76 61H222" stroke="#D3D9F2" stroke-width="3"/>
 <path d="M132 58V30M168 58V30M126 30h48" stroke="${INK}" stroke-width="9"/><path d="M132 58V30M168 58V30M126 30h48" stroke="#8E95C2" stroke-width="4"/>
 <path d="M92 54h116" stroke="${INK}" stroke-width="7"/>${[-48,-29,-10,10,29,48].map(d=>`<circle cx="${150+d}" cy="49" r="8" fill="#9AA0CB" stroke="${INK}" stroke-width="3"/><circle cx="${150+d}" cy="49" r="2.2" fill="${INK}"/>`).join("")}</svg>`;
 const im=new Image();im.src="data:image/svg+xml,"+encodeURIComponent(svg);await im.decode();const k=document.createElement("canvas");k.width=300*S;k.height=900*S;k.getContext("2d").drawImage(im,0,0,k.width,k.height);return strokes(k,2.6)}
