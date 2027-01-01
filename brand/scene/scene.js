import {rng,grow,render} from "./paint.js";
export const DAY={sun:[-.62,-.66,.5],col:["#8FA8DE","#B4C3EA","#DCDDF0","#FBEADB","#FFFDF8"]};
/** A tall cloud: lobes that climb and lean, wide at the foot, with a filled heart behind them. */
export function tower(r,x,base,w,h,lean=0){const s=[];const n=11;for(let i=0;i<n;i++){const t=i/(n-1),half=w*.5*Math.pow(1-t,.72)*(1+.2*Math.sin(t*8+x))+w*.05,m=Math.max(1,Math.round(5*(1-t*.8))),cx=x+lean*t*w;
 s.push([cx,base-t*h*.94,-w*.16,half*.62+w*.05]);
 for(let j=0;j<m;j++){const f=m===1?0:j/(m-1)*2-1,R=w*.135*(1-t*.3)*(.75+r()*.6);s.push([cx+f*half*.86+(r()-.5)*w*.07,base-t*h+(r()-.5)*h*.07+Math.abs(f)*h*.03,(1-f*f)*w*.13+(r()-.5)*50-t*20,R])}}return s}
export function bank(r,W,y,lo,hi,n){return Array.from({length:n},(_,i)=>{const x=(i+.5+(r()-.5)*.8)/n*W,R=lo+Math.pow(r(),1.8)*(hi-lo);return[x,y-R*.15+r()*40,(r()-.5)*120,R]})}
const G={levels:3,kids:[14,9,7],least:6};
export const DUSK={sun:[-.86,-.2,.42],col:['#433A80','#7356A0','#C2719F','#FF9C7E','#FFD9A6']};
export const layers={
 back:(night)=>{const r=rng(23),W=2400,H=1500;return render(W,H,grow([...tower(r,2130,1420,860,1130,-.16),...tower(r,1640,1440,640,430,.12),...tower(r,250,1430,860,760,.06),...tower(r,740,1450,460,280,.1),...tower(r,1200,1460,420,150,0)],r,G),{...DAY,col:['#8AA6DF','#AFC3EC','#D5DBF1','#F6E8DF','#FFFBF4'],base:1490,fade:180,warp:22,k:1.15,brush:9,brush2:5,lift:.30,...(night?{...DUSK,lift:.2}:{})})},
 mid:(night)=>{const r=rng(9),W=2400,H=760;return render(W,H,grow([...bank(r,W,300,60,190,15),...bank(r,W,440,90,170,18),...bank(r,W,600,110,170,18),...bank(r,W,740,110,170,18)],r,G),{...DAY,tile:true,base:9999,fade:10,warp:18,brush:8,brush2:4,lift:.30,...(night?{...DUSK,lift:.12}:{})})},
 front:(night)=>{const r=rng(31),W=2400,H=520;return render(W,H,grow([...bank(r,W,330,60,210,11),...bank(r,W,440,130,200,14),...bank(r,W,560,150,200,14)],r,G),{...DAY,tile:true,base:9999,fade:10,warp:24,k:1.4,brush:10,brush2:6,lift:.36,...(night?{...DUSK,lift:.06}:{})})},
 // Clouds seen from below, for the way down from the page into the evening. Painted upright and then turned over, so the light comes from the low sun.
 veil:(n)=>{const o=[{seed:52,H:680,y:[390,530,650],n:[9,12,14],R:[90,250],col:['#AEB6E2','#CDD0EE','#E9E6F4','#FBE6DE','#FFF9F2'],lift:.36,k:1.4},{seed:77,H:680,y:[360,510,640],n:[10,13,15],R:[80,235],col:['#7F72BA','#AC8AC6','#DD9FBE','#FFBC9F','#FFE4C4'],lift:.24,k:1.3},{seed:18,H:680,y:[380,520,640],n:[11,14,16],R:[70,220],col:['#2E2A66','#4C3F87','#7F579A','#C26F98','#FFA684'],lift:.1,k:1.2}][n],r=rng(o.seed),W=2400;
  const c=render(W,o.H,grow([...o.y.flatMap((y,i)=>bank(r,W,y,o.R[0],i?o.R[1]*.8:o.R[1],o.n[i])),...[470,600].flatMap(y=>bank(r,W,y,150,190,14).map(q=>[q[0],q[1],-190,q[3]]))],r,G),{...DAY,sun:[-.5,-.72,.5],tile:true,base:9999,fade:10,warp:22,brush:9,brush2:5,...o}),t=document.createElement("canvas");t.width=W;t.height=o.H;const g=t.getContext("2d");g.scale(1,-1);g.drawImage(c,0,-o.H);return t},
};
