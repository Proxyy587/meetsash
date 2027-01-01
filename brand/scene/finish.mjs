// Turns the painted PNG files in out/ into the pictures the site uses.
import { readdirSync } from "node:fs"; import { createRequire } from "node:module"; import { dirname, join } from "node:path"; import { fileURLToPath } from "node:url";
const here=dirname(fileURLToPath(import.meta.url)),web=join(here,"../../web"),sharp=createRequire(join(web,"package.json"))("sharp");
const M=join(web,"public/media/"),O=join(here,"out/"),S=join(web,"public/scene/");
for(const f of readdirSync(O).filter(f=>/^(day|dusk|veil)-|^pylon/.test(f)))await sharp(O+f).webp({quality:/back|mid|front|veil/.test(f)?80:88,alphaQuality:90,effort:6}).toFile(S+f.replace("png","webp"));
await sharp(O+"wall.png").resize(2000).webp({quality:78,effort:6}).toFile(S+"dusk.webp");
for(const to of["brand/social.png","web/public/brand/social.png"])await sharp(O+"social.png").png({compressionLevel:9,palette:true,quality:95}).toFile(join(here,"../..",to));
await sharp(O+"installer.png").png({palette:true,quality:96,dither:1,compressionLevel:9}).withMetadata({density:144}).toFile(join(here,"../../scripts/dmg/sky.png"));
// The same paintings, sized for the Mac app's windows.
const A=join(here,"../app/");
for(const t of["day","dusk"]){for(const[n,w,q]of[["back",1600,78],["mid",1400,76],["front",1400,76]])await sharp(`${O}${t}-${n}.png`).resize({width:w}).webp({quality:q,alphaQuality:88,effort:6}).toFile(`${A}${t}-${n}.webp`);for(const k of"abcdef")await sharp(`${O}${t}-${k}.png`).resize({height:380}).webp({quality:86,alphaQuality:92,effort:6}).toFile(`${A}${t}-${k}.webp`);}
const round=async(f,w,h,r)=>sharp(await sharp(O+f).resize(w,h,{fit:"cover"}).toBuffer()).composite([{input:Buffer.from(`<svg width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="${r}"/></svg>`),blend:"dest-in"}]).png().toBuffer();
const go=async(n,parts)=>{const b=await sharp(M+n).composite(await Promise.all(parts.map(async([f,x,y,w,h,r])=>({input:await round(f,w,h,r),left:x,top:y,blend:"atop"})))).webp({quality:86,alphaQuality:95,effort:6}).toBuffer();await sharp(b).toFile(M+n);console.log(n,b.length)};
await go("win-safari.webp",[["pic-wide.png",33,161,1221,520,20],["pic-a.png",236,1136,398,260,16],["pic-b.png",653,1136,398,260,16]]);
await go("win-preview.webp",[["pic-tall.png",1,71,1286,1429,0]]);
